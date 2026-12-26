import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {createMenuCard, createMenuHeader, createMenuRow} from '../models/menu-layout.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import {onChange} from '../../common/models/on-change.ts';

export class RadioStatusMenu {
    [key: string]: any;
    private readonly rows = onChange();
    constructor(menu, icon, {toggle, title, openSettings, deviceChangeSignal = null}) {
        this.menu = menu; this.icon = icon; this.toggle = toggle; this.destroyed = false; this.cleanup = new ResourceScope(); this.client = toggle?._client;
        this.toolkit = {St, Clutter, PopupMenu};
        this.top = createMenuHeader(this.toolkit,
            {iconName: 'bluetooth-active-symbolic', title, checked: Boolean(toggle?.checked),
                action: {label: 'Paramètres Bluetooth', activate: openSettings}});
        this.header = this.top.item;
        this.header.setSensitive(Boolean(toggle) && toggle.visible !== false && toggle.reactive !== false);
        this.cleanup.connect(this.header, 'toggled', (_actor, checked) => {
            if (!this.destroyed && toggle && checked !== Boolean(toggle.checked)) toggle.emit('clicked', 1);
        });
        menu.addMenuItem(this.header);
        this.connectedSection = createMenuCard(this.toolkit);
        // Devices that are merely in range stay folded away until they are wanted.
        this.otherItem = new PopupMenu.PopupSubMenuMenuItem('Autres appareils', false);
        for (const item of [this.connectedSection, this.otherItem])
            menu.addMenuItem(item);
        if (toggle) for (const signal of ['notify::checked', 'notify::icon-name', 'notify::visible', 'notify::reactive'])
            this.cleanup.connect(toggle, signal, () => this.refresh());
        if (this.client && deviceChangeSignal)
            this.cleanup.connect(this.client, deviceChangeSignal, () => this.refresh());
        if (this.client)
            this.cleanup.connect(this.client, 'device-removed', () => this.refresh());
        this.cleanup.connect(menu, 'open-state-changed', (_menu, open) => { if (open) this.refresh(); });
        this.refresh();
    }
    _deviceRow(device) {
        const battery = Number(device.batteryPercentage);
        return createMenuRow(this.toolkit, {
            iconName: device.icon || 'bluetooth-symbolic',
            label: device.alias || 'Périphérique',
            trailing: device.connected
                ? Number.isFinite(battery) ? `${Math.round(battery)} %` : 'Connecté'
                : 'Connecter',
            accessibleName: `${device.connected ? 'Déconnecter' : 'Connecter'} ${device.alias || 'Périphérique'}`,
            onActivate: () => {
                if (!this.destroyed)
                    this.client?.toggleDevice(device).catch(error => console.error('G-OS Bluetooth device:', error));
            },
        });
    }
    refresh() {
        if (this.destroyed) return;
        const enabled = Boolean(this.toggle?.checked);
        this.header.setToggleState(enabled);
        this.header.setSensitive(Boolean(this.toggle) && this.toggle.visible !== false && this.toggle.reactive !== false);
        if (this.toggle?.icon_name) {
            this.icon.icon_name = this.toggle.icon_name;
            this.top.update({iconName: this.toggle.icon_name});
        }
        const devices: any[] = enabled ? Array.from(this.client?.getDevices?.() ?? []) : [];
        const connected = Array.from(devices.filter(device => device.connected));
        const available = Array.from(devices.filter(device => !device.connected && device.connectable !== false)).slice(0, 4);
        const facts = [...connected, ...available].map(device => [device.get_object_path?.() ?? device.address, device.alias, device.icon,
            device.connected, Number(device.batteryPercentage)]);
        this.rows(facts, () => {
            this.connectedSection.removeAll();
            for (const device of connected)
                this.connectedSection.addMenuItem(this._deviceRow(device));
            this.otherItem.menu.removeAll();
            for (const device of available)
                this.otherItem.menu.addMenuItem(this._deviceRow(device));
        });
        this.connectedSection.box.visible = connected.length > 0;
        this.otherItem.visible = available.length > 0;
        this.top.update({detail: !enabled ? 'Désactivé' : connected.length > 1 ? `${connected.length} appareils connectés`
            : connected.length === 1 ? '1 appareil connecté' : 'Aucun appareil'});
    }
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true; this.cleanup.dispose();
    }
}
