import type Gio from 'gi://Gio';
import type Gvc from 'gi://Gvc';
import Shell from 'gi://Shell';
import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import {ResourceScope, signal} from 'gnome-extension-framework/runtime';
import {gioIcon} from 'gnome-extension-framework/ui';
import {lookupApp} from '../../core/services/apps.ts';
import type {AppVolumeEntry} from '../components/app-volume-list.ts';
import {appVolume, desktopIds, isAppStream} from '../models/app-volumes.ts';

/** The icon GNOME gives to the streams that have none. */
const NO_ICON = 'application-x-executable';
/** The volume given back to an application that was at zero. */
const AUDIBLE = 0.25;

interface Origin {
    readonly key: string;
    readonly name: string;
    readonly icon: Gio.Icon;
}

/** The application that plays a stream; its key is its desktop file, when it is known. */
export function originOf(stream: Gvc.MixerStream): Origin {
    const iconName = stream.get_icon_name();
    const icon = iconName && iconName !== NO_ICON ? iconName : null;
    const name = stream.get_name() || stream.get_description() || 'Application';
    const app = lookupApp(...desktopIds(stream.get_application_id(), icon, stream.get_name()))
        ?? Shell.AppSystem.get_default().get_running().find(running => running.get_name().toLowerCase() === name.toLowerCase());
    return app ? {key: app.get_id(), name: app.get_name(), icon: app.get_icon()}
        : {key: name, name, icon: icon ? stream.get_gicon() : gioIcon('audio-x-generic-symbolic')};
}

/** The slider of an application, which sets all its streams at once. */
class AppVolume implements AppVolumeEntry {
    readonly key: string;
    readonly name: string;
    readonly icon: Gio.Icon;
    readonly slider = new Slider.Slider(0);
    readonly muted = signal(false);
    readonly percentage = signal('');
    private streams: readonly Gvc.MixerStream[] = [];
    private scope = new ResourceScope();
    private syncing = false;
    /** While the pointer holds the slider, the answers of the sound server, which come late, do not move it. */
    private held = false;

    constructor(origin: Origin, private readonly control: Gvc.MixerControl, private readonly maximum: () => number) {
        ({key: this.key, name: this.name, icon: this.icon} = origin);
        this.slider.accessible_name = `Volume de ${this.name}`;
        // Destroyed with its line, and these connections with it. Its own signals are missing from the types.
        const slider = this.slider as {connect(name: string, callback: () => void): number};
        slider.connect('drag-begin', () => { this.held = true; });
        slider.connect('drag-end', () => {
            this.held = false;
            this.refresh();
        });
        slider.connect('notify::value', () => {
            if (!this.syncing)
                this.setVolume(Math.round(this.slider.value * this.maximum()));
        });
    }

    follow(streams: readonly Gvc.MixerStream[]): void {
        this.scope.dispose();
        this.scope = new ResourceScope();
        this.streams = streams;
        for (const stream of streams) {
            for (const name of ['notify::volume', 'notify::is-muted'])
                this.scope.connect(stream, name, () => this.refresh());
        }
        this.refresh();
    }

    release(): void {
        this.scope.dispose();
        this.scope = new ResourceScope();
        this.held = false;
    }

    toggleMute(): void {
        const {volume, muted} = appVolume(this.streams);
        if (muted && volume === 0)
            this.setVolume(Math.round(this.control.get_vol_max_norm() * AUDIBLE));
        else
            this.mute(!muted);
    }

    private setVolume(volume: number): void {
        for (const stream of this.streams) {
            stream.set_volume(volume);
            stream.push_volume();
        }
        this.mute(volume === 0);
    }

    private mute(muted: boolean): void {
        for (const stream of this.streams)
            stream.change_is_muted(muted);
        this.refresh(muted);
    }

    /** `asked` is the state the user just asked for, which the sound server confirms later. */
    private refresh(asked: boolean | null = null): void {
        const {volume, muted} = appVolume(this.streams);
        this.muted.set(asked ?? muted);
        this.percentage.set(this.muted.get() ? 'Muet' : `${Math.round(volume / this.control.get_vol_max_norm() * 100)} %`);
        if (this.held)
            return;
        this.syncing = true;
        this.slider.value = Math.min(1, volume / this.maximum());
        this.syncing = false;
    }
}

/** The applications that play sound, followed only while the menu that shows them is open. */
export class AppVolumes {
    readonly entries = signal<readonly AppVolume[]>([]);
    private scope = new ResourceScope();

    constructor(private readonly control: Gvc.MixerControl, private readonly maximum: () => number) {}

    start(): void {
        this.stop();
        for (const name of ['stream-added', 'stream-removed', 'state-changed'])
            this.scope.connect(this.control, name, () => this.sync());
        this.sync();
    }

    stop(): void {
        this.scope.dispose();
        this.scope = new ResourceScope();
        for (const entry of this.entries.get())
            entry.release();
    }

    /** Keeps the line of an application whose streams change, so that a slider can be held from one song to the next. */
    private sync(): void {
        const known = new Map(this.entries.get().map(entry => [entry.key, entry]));
        const playing = new Map<string, {origin: Origin; streams: Gvc.MixerStream[]}>();
        for (const stream of this.control.get_sink_inputs().filter(isAppStream)) {
            const origin = originOf(stream);
            const app = playing.get(origin.key) ?? {origin, streams: []};
            app.streams.push(stream);
            playing.set(origin.key, app);
        }
        const entries = [...playing.values()].map(({origin, streams}) => {
            const entry = known.get(origin.key) ?? new AppVolume(origin, this.control, this.maximum);
            entry.follow(streams);
            known.delete(origin.key);
            return entry;
        });
        for (const gone of known.values())
            gone.release();
        this.entries.set(entries.sort((a, b) => a.name.localeCompare(b.name)));
    }
}
