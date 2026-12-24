import Gio from 'gi://Gio';
import St from 'gi://St';
import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import Clutter from 'gi://Clutter';
import {createMenuCard, createMenuControlRow, createMenuHeader, createMenuItem, createMenuSwitchRow} from '../models/menu-layout.ts';
import { ResourceScope, effect } from 'gnome-extension-framework/runtime';
import {expandHorizontally} from '../models/menu-rows.ts';
import {createGLibTaskScheduler} from '../../core/services/glib-task-scheduler.ts';
import {createScreenBrightnessList} from '../components/screen-brightness-list.ts';
import {ScreenBrightness, type BrightnessScale} from './screen-brightness.ts';

export class DisplayStatusMenu {
    [key: string]: any;
    constructor(menu, { brightnessManager, openSettings}) {
        this.syncingBrightness = false; this.syncingNightLight = false; this.destroyed = false;
        this.tasks = createGLibTaskScheduler();
        this.cleanup = new ResourceScope();
        this.brightnessCleanup = new ResourceScope();
        this.brightnessManager = brightnessManager;
        this.brightness = null;
        this.nightLight = new Gio.Settings({schema_id: 'org.gnome.settings-daemon.plugins.color'});
        const toolkit = {St, Clutter, PopupMenu};
        menu.addMenuItem(createMenuHeader(toolkit, {iconName: 'display-brightness-symbolic', title: 'Luminosité',
            action: {label: 'Paramètres d’affichage', activate: openSettings}}).item);
        this.brightnessSlider = expandHorizontally(new Slider.Slider(0));
        this.brightnessSlider.accessible_name = 'Luminosité de l’écran';
        const brightnessRow = createMenuControlRow(toolkit,
            {iconName: 'display-brightness-symbolic', control: this.brightnessSlider, value: '—'});
        this.brightnessValue = brightnessRow.controlValue;
        menu.addMenuItem(brightnessRow);
        this.cleanup.connect(this.brightnessSlider, 'notify::value', () => this._writeBrightness());
        this._addScreens(menu, toolkit);

        this.nightLightItem = createMenuSwitchRow(toolkit, {iconName: 'night-light-symbolic', label: 'Mode nuit',
            checked: this.nightLight.get_boolean('night-light-enabled')}).item;
        const night = createMenuCard(toolkit);
        menu.addMenuItem(night);
        night.addMenuItem(this.nightLightItem);
        this.cleanup.connect(this.nightLightItem, 'toggled', (_item, state) => {
            if (!this.destroyed && !this.syncingNightLight)
                this.nightLight.set_boolean('night-light-enabled', state);
        });

        this.temperatureSlider = expandHorizontally(new Slider.Slider(0));
        this.temperatureSlider.accessible_name = 'Température du mode nuit';
        this.temperatureRow = createMenuControlRow(toolkit,
            {iconName: 'thermometer-sun-symbolic', control: this.temperatureSlider});
        this.temperatureValue = this.temperatureRow.controlValue;
        night.addMenuItem(this.temperatureRow);
        this.cleanup.connect(this.temperatureSlider, 'notify::value', () => this._writeTemperature());
        for (const signal of ['changed::night-light-enabled', 'changed::night-light-temperature'])
            this.cleanup.connect(this.nightLight, signal, () => this._refreshNightLight());

        if (brightnessManager)
            this.cleanup.connect(brightnessManager, 'changed', () => this._syncBrightnessScale());
        this._refreshNightLight(); this._syncBrightnessScale();
    }
    /** The brightness of each screen, under the slider that sets them together. Hidden when there is only one. */
    _addScreens(menu, toolkit) {
        this.screens = new ScreenBrightness();
        this.cleanup.add(() => this.screens.stop());
        const list = createMenuItem(toolkit);
        list.add_child(createScreenBrightnessList(this.screens));
        menu.addMenuItem(list);
        this.cleanup.add(effect(() => { list.visible = this.screens.entries.get().length > 0; }));
    }
    /** Raises or lowers the brightness of the screen under the pointer by a part of its maximum. GNOME shows it in its bubble. */
    adjust(change) {
        const screen = global.backend.get_current_logical_monitor();
        const scale = this.brightnessManager?.scales.find(({monitor}) => monitor === screen);
        if (scale)
            scale.value = Math.max(0, Math.min(1, scale.value + change));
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
        this.tasks.cancel('brightness');
        this.brightnessCleanup.dispose();
        this.brightnessCleanup = new ResourceScope();
        this.brightnessScale = this.brightnessManager?.globalScale ?? null;
        this.screens.show(this.brightnessManager?.scales ?? []);
        if (!this.brightnessScale) {
            this._disableBrightness();
            return;
        }
        const scale: BrightnessScale = this.brightnessScale;
        this.brightnessCleanup.connect(scale, 'notify::value', () => this._updateBrightness(scale.value * 100));
        this._updateBrightness(scale.value * 100);
    }
    _updateBrightness(value) {
        if (this.destroyed) return;
        if (!Number.isFinite(value) || value < 0 || value > 100) return this._disableBrightness();
        this.tasks.cancel('brightness');
        this.brightness = Math.round(value);
        this.syncingBrightness = true; this.brightnessSlider.value = this.brightness / 100;
        this.syncingBrightness = false; this.brightnessSlider.reactive = true;
        this.brightnessSlider.can_focus = true; this.brightnessValue.text = `${this.brightness} %`;
    }
    _disableBrightness(message = 'Indisponible') {
        if (this.destroyed) return;
        this.tasks.cancel('brightness');
        this.brightness = null; this.brightnessSlider.reactive = false;
        this.brightnessSlider.can_focus = false; this.brightnessValue.text = message;
    }
    _writeBrightness() {
        if (this.syncingBrightness || this.destroyed || this.brightness === null || !this.brightnessScale) return;
        this.brightness = Math.round(Math.max(0, Math.min(1, this.brightnessSlider.value)) * 100);
        this.brightnessValue.text = `${this.brightness} %`;
        const scale: BrightnessScale = this.brightnessScale;
        const value = this.brightness / 100;
        this.tasks.timeout('brightness', 80, () => {
            if (this.brightnessScale !== scale || this.brightness !== Math.round(value * 100))
                return;
            try {
                scale.value = value;
            } catch (error) {
                console.warn('G-OS : réglage de la luminosité impossible', error);
                this._disableBrightness('Erreur');
            }
        });
    }
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.tasks.destroy();
        this.brightnessCleanup.dispose(); this.cleanup.dispose();
        this.brightnessScale = null;
    }
}
