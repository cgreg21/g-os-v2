import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import Clutter from 'gi://Clutter';
import {addMenuFooter, createMenuControlRow, createMenuHeader, createMenuSwitchRow} from '../models/menu-layout.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';
import {expandHorizontally} from '../models/menu-rows.ts';

interface BrightnessScale {
    value: number;
    connect(signal: string, callback: () => void): number;
    disconnect(id: number): void;
}

export class DisplayStatusMenu {
    [key: string]: any;
    constructor(menu, { brightnessManager, openSettings}) {
        this.syncingBrightness = false; this.syncingNightLight = false; this.destroyed = false;
        this.cleanup = new ResourceScope();
        this.brightnessCleanup = new ResourceScope();
        this.brightnessManager = brightnessManager;
        this.brightness = null;
        this.nightLight = new Gio.Settings({schema_id: 'org.gnome.settings-daemon.plugins.color'});
        const toolkit = {St, Clutter, PopupMenu};
        menu.addMenuItem(createMenuHeader(toolkit, {iconName: 'video-display-symbolic', title: 'Affichage'}).item);
        this.brightnessSlider = expandHorizontally(new Slider.Slider(0));
        this.brightnessSlider.accessible_name = 'Luminosité de l’écran';
        const brightnessRow = createMenuControlRow(toolkit,
            {iconName: 'display-brightness-symbolic', control: this.brightnessSlider, value: '—'});
        this.brightnessValue = brightnessRow.controlValue;
        menu.addMenuItem(brightnessRow);
        this.cleanup.add(disconnect(this.brightnessSlider, this.brightnessSlider.connect('notify::value', () => this._writeBrightness())));

        this.nightLightItem = createMenuSwitchRow(toolkit, {iconName: 'night-light-symbolic', label: 'Mode nuit',
            checked: this.nightLight.get_boolean('night-light-enabled')}).item;
        this.nightLightToggle = this.nightLightItem;
        menu.addMenuItem(this.nightLightItem);
        this.cleanup.add(disconnect(this.nightLightItem, this.nightLightItem.connect('toggled', (_item, state) => {
            if (!this.destroyed && !this.syncingNightLight)
                this.nightLight.set_boolean('night-light-enabled', state);
        })));

        this.temperatureSlider = expandHorizontally(new Slider.Slider(0));
        this.temperatureSlider.accessible_name = 'Température du mode nuit';
        this.temperatureRow = createMenuControlRow(toolkit,
            {iconName: 'thermometer-sun-symbolic', control: this.temperatureSlider});
        this.temperatureValue = this.temperatureRow.controlValue;
        menu.addMenuItem(this.temperatureRow);
        this.cleanup.add(disconnect(this.temperatureSlider, this.temperatureSlider.connect('notify::value', () => this._writeTemperature())));
        for (const signal of ['changed::night-light-enabled', 'changed::night-light-temperature'])
            this.cleanup.add(disconnect(this.nightLight, this.nightLight.connect(signal, () => this._refreshNightLight())));
        addMenuFooter(menu, toolkit, 'Paramètres d’affichage', openSettings);

        if (brightnessManager)
            this.cleanup.add(disconnect(brightnessManager,
                brightnessManager.connect('changed', () => this._syncBrightnessScale())));
        this._refreshNightLight(); this._syncBrightnessScale();
    }
    _refreshNightLight() {
        if (this.destroyed) return;
        const enabled = this.nightLight.get_boolean('night-light-enabled');
        const temperature = this.nightLight.get_uint('night-light-temperature');
        this.syncingNightLight = true;
        this.nightLightItem.setToggleState(enabled);
        this.temperatureSlider.value = Math.max(0, Math.min(1, (temperature - 1000) / 9000));
        this.syncingNightLight = false;
        this.temperatureValue.text = `${temperature.toLocaleString()} K`;
        this.temperatureRow.visible = enabled;
    }
    _writeTemperature() {
        if (this.syncingNightLight || this.destroyed) return;
        this.nightLight.set_uint('night-light-temperature',
            Math.round(1000 + Math.max(0, Math.min(1, this.temperatureSlider.value)) * 9000));
    }
    _syncBrightnessScale() {
        if (this.destroyed) return;
        if (this.brightnessWriteSource)
            GLib.source_remove(this.brightnessWriteSource);
        this.brightnessWriteSource = 0;
        this.brightnessCleanup.dispose();
        this.brightnessCleanup = new ResourceScope();
        this.brightnessScale = this.brightnessManager?.globalScale ?? null;
        if (!this.brightnessScale) {
            this._disableBrightness();
            return;
        }
        const scale: BrightnessScale = this.brightnessScale;
        this.brightnessCleanup.add(disconnect(scale,
            scale.connect('notify::value', () => this._updateBrightness(scale.value * 100))));
        this._updateBrightness(scale.value * 100);
    }
    _updateBrightness(value) {
        if (this.destroyed) return;
        if (!Number.isFinite(value) || value < 0 || value > 100) return this._disableBrightness();
        if (this.brightnessWriteSource)
            GLib.source_remove(this.brightnessWriteSource);
        this.brightnessWriteSource = 0;
        this.brightness = Math.round(value);
        this.syncingBrightness = true; this.brightnessSlider.value = this.brightness / 100;
        this.syncingBrightness = false; this.brightnessSlider.reactive = true;
        this.brightnessSlider.can_focus = true; this.brightnessValue.text = `${this.brightness} %`;
    }
    _disableBrightness(message = 'Indisponible') {
        if (this.destroyed) return;
        if (this.brightnessWriteSource)
            GLib.source_remove(this.brightnessWriteSource);
        this.brightnessWriteSource = 0;
        this.brightness = null; this.brightnessSlider.reactive = false;
        this.brightnessSlider.can_focus = false; this.brightnessValue.text = message;
    }
    _writeBrightness() {
        if (this.syncingBrightness || this.destroyed || this.brightness === null || !this.brightnessScale) return;
        this.brightness = Math.round(Math.max(0, Math.min(1, this.brightnessSlider.value)) * 100);
        this.brightnessValue.text = `${this.brightness} %`;
        if (this.brightnessWriteSource) GLib.source_remove(this.brightnessWriteSource);
        const scale: BrightnessScale = this.brightnessScale;
        const value = this.brightness / 100;
        this.brightnessWriteSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 80, () => {
            this.brightnessWriteSource = 0;
            if (this.destroyed || this.brightnessScale !== scale || this.brightness !== Math.round(value * 100))
                return GLib.SOURCE_REMOVE;
            try {
                scale.value = value;
            } catch (error) {
                console.warn('G-OS : réglage de la luminosité impossible', error);
                this._disableBrightness('Erreur');
            }
            return GLib.SOURCE_REMOVE;
        });
    }
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        if (this.brightnessWriteSource) GLib.source_remove(this.brightnessWriteSource);
        this.brightnessWriteSource = 0;
        this.brightnessCleanup.dispose(); this.cleanup.dispose();
        this.brightnessScale = null;
    }
}
