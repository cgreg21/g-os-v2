import Gio from 'gi://Gio';
import St from 'gi://St';
import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import Clutter from 'gi://Clutter';
import {addMenuFooter, createMenuControlRow, createMenuHeader, createMenuItem, createMenuRow, createMenuSection} from '../models/menu-layout.ts';
import { effect, ResourceScope } from 'gnome-extension-framework/runtime';
import {createAppVolumeList} from '../components/app-volume-list.ts';
import {expandHorizontally} from '../models/menu-rows.ts';
import {AppVolumes} from './app-volumes.ts';

export class SoundStatusMenu {
    [key: string]: any;
    constructor(menu, icon, {control, openSettings}) {
        this.menu = menu;
        this.icon = icon;
        this.control = control;
        this.destroyed = false;
        this.soundSettings = new Gio.Settings({schema_id: 'org.gnome.desktop.sound'});
        this.cleanup = new ResourceScope();
        this.streamCleanup = new ResourceScope();
        this.toolkit = {St, Clutter, PopupMenu};
        this.header = createMenuHeader(this.toolkit, {iconName: 'audio-volume-high-symbolic', title: 'Son', checked: true});
        this.cleanup.connect(this.header.item, 'toggled', (_item, enabled) => {
            if (!this.destroyed && this.stream && enabled === this._isMuted())
                this.toggleMute();
        });
        menu.addMenuItem(this.header.item);

        this.slider = new Slider.Slider(0);
        expandHorizontally(this.slider);
        this.slider.accessible_name = 'Volume de sortie';
        this.cleanup.connect(this.slider, 'notify::value', () => this.changeVolume());
        this.volumeRow = createMenuControlRow(this.toolkit,
            {iconName: 'audio-volume-high-symbolic', control: this.slider, value: 'Volume indisponible'});
        this.volumeIcon = this.volumeRow.controlIcon;
        this.percentage = this.volumeRow.controlValue;
        menu.addMenuItem(this.volumeRow);

        this.addApplications(menu);

        menu.addMenuItem(createMenuSection(this.toolkit, 'Sortie'));
        this.devices = new PopupMenu.PopupMenuSection();
        menu.addMenuItem(this.devices);

        this.inputTitle = createMenuSection(this.toolkit, 'Entrée');
        this.inputRow = createMenuRow(this.toolkit, {iconName: 'audio-input-microphone-symbolic', label: ''});
        this.inputTitle.visible = false;
        this.inputRow.visible = false;
        menu.addMenuItem(this.inputTitle);
        menu.addMenuItem(this.inputRow);
        addMenuFooter(menu, this.toolkit, 'Paramètres du son', openSettings);
        this.cleanup.connect(menu, 'open-state-changed', (actor, open) => {
            if (this.destroyed)
                return;
            if (open) {
                this.syncOutput();
                this.apps.start();
            } else {
                this.apps.stop();
            }
        });
        for (const signal of ['state-changed', 'default-sink-changed', 'default-source-changed', 'stream-added', 'stream-removed', 'output-added', 'output-removed', 'input-added', 'input-removed'])
            this.cleanup.connect(control, signal, () => this.syncOutput());
        this.cleanup.connect(this.soundSettings, 'changed::allow-volume-above-100-percent', () => this._syncAmplification());
        this.syncOutput();
    }

    /** The volume of each application, hidden while none plays sound. */
    addApplications(menu) {
        this.apps = new AppVolumes(this.control, () => this._maximumVolume());
        this.cleanup.add(() => this.apps.stop());
        const title = createMenuSection(this.toolkit, 'Applications');
        const list = createMenuItem(this.toolkit);
        list.add_child(createAppVolumeList(this.apps));
        menu.addMenuItem(title);
        menu.addMenuItem(list);
        this.cleanup.add(effect(() => {
            title.visible = list.visible = this.apps.entries.get().length > 0;
        }));
    }

    syncOutput() {
        if (this.destroyed)
            return;
        const stream = this.control.get_default_sink();
        if (stream !== this.stream) {
            this.streamCleanup.dispose();
            this.stream = stream;
            if (stream) {
                for (const signal of ['notify::volume', 'notify::is-muted'])
                    this.streamCleanup.connect(stream, signal, () => this.refresh());
            }
        }
        this.refresh();
        this.refreshDevices();
        this.refreshInput();
    }

    /**
     * `pendingMute` is the state just requested by the user: the server confirms it later through
     * `notify::is-muted`, so the icon and the switch show it at once instead of the stale stream state.
     */
    refresh(pendingMute: boolean | null = null) {
        if (this.destroyed)
            return;
        const normalMaximum = this.control.get_vol_max_norm() || 1;
        const maximum = this._maximumVolume();
        const level = this.stream ? Math.max(0, this.stream.volume / normalMaximum) : 0;
        const volume = this.stream ? Math.max(0, Math.min(1, this.stream.volume / maximum)) : 0;
        const muted = pendingMute ?? (!this.stream || this.stream.is_muted || volume === 0);
        this.syncing = true;
        this.slider.value = volume;
        this.syncing = false;
        this.volumeRow.visible = Boolean(this.stream);
        this.slider.reactive = Boolean(this.stream);
        this.slider.can_focus = Boolean(this.stream);
        this.header.item.setToggleState(!muted);
        this.header.item.setSensitive(Boolean(this.stream));
        const icon = muted ? 'audio-volume-muted-symbolic' : volume < 0.34 ? 'audio-volume-low-symbolic'
            : volume < 0.67 ? 'audio-volume-medium-symbolic' : 'audio-volume-high-symbolic';
        this.icon.icon_name = icon;
        this.header.icon.icon_name = icon;
        this.volumeIcon.icon_name = icon;
        this.percentage.text = this.stream ? `${Math.round(level * 100)} %${muted ? ' - Muet' : ''}` : '—';
    }

    changeVolume() {
        if (this.destroyed || this.syncing || !this.stream)
            return;
        const volume = Math.round(Math.max(0, Math.min(1, this.slider.value)) * this._maximumVolume());
        this.stream.set_volume(volume);
        this.stream.push_volume();
        this.stream.change_is_muted(volume === 0);
        this.refresh();
    }

    _maximumVolume() {
        const normal = this.control.get_vol_max_norm() || 1;
        if (!this.soundSettings.get_boolean('allow-volume-above-100-percent'))
            return normal;
        return Math.max(normal, this.control.get_vol_max_amplified() || normal);
    }

    _syncAmplification() {
        if (this.destroyed)
            return;
        const normal = this.control.get_vol_max_norm() || 1;
        if (!this.soundSettings.get_boolean('allow-volume-above-100-percent') &&
            this.stream && this.stream.volume > normal) {
            this.stream.set_volume(normal);
            this.stream.push_volume();
        }
        this.refresh();
    }

    /** Raises or lowers the volume by a part of the normal maximum, and shows it in the bubble of GNOME unless the menu does. */
    adjust(change) {
        if (this.destroyed || !this.stream)
            return;
        const normal = this.control.get_vol_max_norm() || 1;
        const maximum = this._maximumVolume();
        this.syncing = true;
        this.slider.value = Math.max(0, Math.min(1, (this.stream.volume + change * normal) / maximum));
        this.syncing = false;
        this.changeVolume();
        if (!this.menu.isOpen)
            Main.osdWindowManager.showAll(Gio.ThemedIcon.new(this.icon.icon_name), null, this.slider.value * maximum / normal, maximum / normal);
    }

    _isMuted() {
        return Boolean(this.stream) && (this.stream.is_muted || this.stream.volume === 0);
    }

    toggleMute() {
        if (this.destroyed || !this.stream)
            return;
        const muted = this._isMuted();
        if (muted && this.stream.volume === 0) {
            this.stream.set_volume(Math.round(this.control.get_vol_max_norm() * 0.25));
            this.stream.push_volume();
        }
        this.stream.change_is_muted(!muted);
        this.refresh(!muted);
    }

    refreshDevices() {
        if (this.destroyed)
            return;
        this.devices.removeAll();
        const available = this.control.get_sinks().map(stream => ({
            stream, device: this.control.lookup_device_from_stream(stream),
            label: stream.get_description() || stream.get_name() || 'Sortie audio',
        })).filter(entry => entry.device);
        for (const entry of available) {
            this.devices.addMenuItem(createMenuRow(this.toolkit, {
                iconName: /headphone|casque/i.test(entry.label)
                    ? 'audio-headphones-symbolic' : 'audio-speakers-symbolic',
                label: entry.label,
                checked: entry.stream === this.stream,
                onActivate: () => {
                    if (!this.destroyed)
                        this.control.change_output(entry.device.get_id());
                },
            }));
        }
        if (!available.length)
            this.devices.addMenuItem(createMenuRow(this.toolkit, {label: 'Aucune sortie audio disponible'}));
    }

    refreshInput() {
        if (this.destroyed || !this.inputRow)
            return;
        const sources = this.control.get_sources?.() ?? [];
        const source = this.control.get_default_source?.();
        this.inputTitle.visible = sources.length > 0;
        this.inputRow.visible = sources.length > 0;
        if (!source) {
            this.inputRow.rowLabel.text = sources.length ? 'Entrée audio disponible' : '';
            return;
        }
        const device = this.control.lookup_input_id?.(source.get_id?.());
        this.inputRow.rowLabel.text = source.get_description?.() || source.get_name?.() ||
            device?.get_description?.() || 'Microphone';
    }

    destroy() {
        if (this.destroyed)
            return;
        this.destroyed = true;
        this.cleanup.dispose();
        this.streamCleanup.dispose();
    }
}
