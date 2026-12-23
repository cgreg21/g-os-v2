import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {call} from '../../common/services/gio-call.ts';
import {trackLength} from '../models/track-time.ts';
import {createMediaProgress} from './media-progress.ts';
import {WebCover} from './web-cover.ts';
import type {Service} from '../../app/service.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {WidgetInstancesService} from '../../widget-system/services/instances-service.ts';
import type {WidgetApiExtensions} from '../../widget-system/models/api-extensions.ts';

export type MediaState = {
    player: any;
    title: string;
    artist: string;
    identity: string;
    cover: string;
    playing: boolean;
    canPlay: boolean;
    canPrevious: boolean;
    canNext: boolean;
    playerCount: number;
    /** Of the track, in seconds; 0 when it is not known. */
    length: number;
    canSeek: boolean;
};

const PLAYER = 'org.mpris.MediaPlayer2.Player';

/**
 * The MPRIS players GNOME shows in its message list, followed while something needs them: the media indicator
 * of the panel, a media widget, or a view retained by a widget. Gives widgets the `media` part of their api.
 */
export class MediaService implements Service {
    private readonly scope = new ResourceScope();
    private source: any = null;
    private sourceScope: ResourceScope | null = null;
    private readonly players = new Map<any, ResourceScope>();
    private selected: any = null;
    private users = 0;
    private readonly listeners = new Set<() => void>();
    private readonly webCover = new WebCover(() => this.refresh());

    constructor(private readonly settings: SettingsService, private readonly instances: WidgetInstancesService,
        private readonly extensions: WidgetApiExtensions) {}

    start(): void {
        this.settings.watch(['panel-show-media'], () => this.sync(), this.scope);
        this.scope.add(this.instances.instances.subscribe(() => this.sync()));
        this.extensions.provide('media', {
            state: () => this.state(),
            action: (action) => this.action(action),
            cycle: () => this.cycle(),
            retain: () => {
                this.users++;
                this.sync();
                let released = false;
                return () => {
                    if (released)
                        return;
                    released = true;
                    this.users--;
                    this.sync();
                };
            },
            subscribe: (callback) => this.subscribe(callback),
            position: () => this.position(),
            progress: (scope) => createMediaProgress(this, scope),
        }, this.scope);
        this.sync();
    }

    stop(): void {
        this.scope.dispose();
        this.stopTracking();
        this.listeners.clear();
        this.webCover.stop();
    }

    private stopTracking(): void {
        this.sourceScope?.dispose();
        this.sourceScope = null;
        for (const scope of this.players.values())
            scope.dispose();
        this.players.clear();
        this.source = null;
        this.selected = null;
    }

    private sync(): void {
        const enabled = this.users > 0 || this.settings.bool('panel-show-media') ||
            this.instances.instances.get().some((instance) => instance.enabled && instance.widget === 'media');
        const source = enabled ? (Main.panel.statusArea as any)?.dateMenu?._messageList?._messageView?._mediaSource ?? null : null;
        if (source !== this.source) {
            this.stopTracking();
            this.source = source;
            if (source) {
                this.sourceScope = new ResourceScope();
                for (const name of ['player-added', 'player-removed'])
                    this.sourceScope.connect(source, name, () => this.sync());
            }
        }
        const players = source?.players ?? [];
        for (const [player, scope] of this.players) {
            if (!players.includes(player)) {
                this.players.delete(player);
                scope.dispose();
            }
        }
        for (const player of players) {
            if (!this.players.has(player)) {
                const scope = new ResourceScope();
                scope.connect(player, 'changed', () => this.refresh());
                this.players.set(player, scope);
            }
        }
        this.refresh();
    }

    subscribe(callback: () => void): () => void {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    state(): MediaState {
        const players = [...this.players.keys()].filter((player) => {
            try {
                return player.canPlay && typeof player.status === 'string';
            } catch {
                return false;
            }
        });
        const player = players.includes(this.selected) ? this.selected
            : players.find((candidate) => candidate.status === 'Playing') ?? players[0] ?? null;
        return {
            player,
            title: player?.trackTitle || 'Aucune lecture',
            artist: player?.trackArtists?.join(', ') || (player ? 'Artiste inconnu' : 'Aucun lecteur actif'),
            identity: player?.app?.get_name() || player?.source?.title || 'Lecteur média',
            cover: this.webCover.local(player?.trackCoverUrl || ''),
            playing: player?.status === 'Playing',
            canPlay: Boolean(player?.canPlay),
            canPrevious: Boolean(player?.canGoPrevious),
            canNext: Boolean(player?.canGoNext),
            playerCount: players.length,
            length: trackLength(player?._playerProxy?.Metadata?.['mpris:length']?.deepUnpack()),
            canSeek: Boolean(player?._playerProxy?.get_cached_property('CanSeek')?.deepUnpack()) && trackId(player) !== null,
        };
    }

    private refresh(): void {
        for (const listener of [...this.listeners])
            listener();
    }

    cycle(): void {
        const players = [...this.players.keys()];
        if (players.length < 2)
            return;
        const index = players.indexOf(this.state().player);
        this.selected = players[(index + 1) % players.length];
        this.refresh();
    }

    action(action: string): void {
        const state = this.state();
        const allowed: Record<string, boolean> = {playPause: state.canPlay, previous: state.canPrevious, next: state.canNext,
            raise: Boolean(state.player)};
        if (allowed[action])
            state.player[action]();
    }

    /** Where the current track is, in seconds; null when the player does not tell. */
    async position(): Promise<number | null> {
        const proxy: Gio.DBusProxy | undefined = this.state().player?._playerProxy;
        if (!proxy)
            return null;
        try {
            const reply = await call<GLib.Variant>(done => proxy.get_connection().call(proxy.get_name(), proxy.get_object_path(),
                'org.freedesktop.DBus.Properties', 'Get', new GLib.Variant('(ss)', [PLAYER, 'Position']), null,
                Gio.DBusCallFlags.NONE, 1000, null, done), (source, result) => source.call_finish(result));
            return Number((reply.recursiveUnpack() as [unknown])[0]) / 1e6;
        } catch {
            return null;
        }
    }

    seek(seconds: number): void {
        const {player, canSeek} = this.state();
        const track = trackId(player);
        if (canSeek && track)
            player._playerProxy.call('SetPosition', new GLib.Variant('(ox)', [track, Math.round(seconds * 1e6)]),
                Gio.DBusCallFlags.NONE, 1000, null, null);
    }
}

/** What names the track to its player; null for the players that give none, or a wrong one. */
function trackId(player: any): string | null {
    const id = player?._playerProxy?.Metadata?.['mpris:trackid']?.deepUnpack();
    return typeof id === 'string' && GLib.Variant.is_object_path(id) ? id : null;
}
