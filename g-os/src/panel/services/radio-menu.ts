import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {addMenuFooter, createMenuHeader, createMenuRow, createMenuSection} from '../models/menu-layout.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

export class RadioStatusMenu {
    [key: string]: any;
    constructor(menu, icon, {toggle, title, openSettings, deviceChangeSignal = null}) {
        this.menu = menu; this.icon = icon; this.toggle = toggle; this.destroyed = false; this.cleanup = new ResourceScope(); this.client = toggle?._client;
        this.toolkit = {St, Clutter, PopupMenu};
        const header = createMenuHeader(this.toolkit,
            {iconName: 'bluetooth-active-symbolic', title, checked: Boolean(toggle?.checked)});
        this.header = header.item;
        this.headerIcon = header.icon;
        this.header.setSensitive(Boolean(toggle) && toggle.visible !== false && toggle.reactive !== false);
        this.cleanup.add(disconnect(this.header, this.header.connect('toggled', (_actor, checked) => {
            if (!this.destroyed && toggle && checked !== Boolean(toggle.checked)) toggle.emit('clicked', 1);
        })));
        menu.addMenuItem(this.header);
        this.connectedTitle = createMenuSection(this.toolkit, 'Périphériques connectés');
        this.connectedSection = new PopupMenu.PopupMenuSection();
        // Devices that are merely in range stay folded away until they are wanted.
        this.otherItem = new PopupMenu.PopupSubMenuMenuItem('Autres appareils', false);
        this.emptyRow = createMenuRow(this.toolkit, {label: 'Aucun appareil disponible'});
        for (const item of [this.connectedTitle, this.connectedSection, this.otherItem, this.emptyRow])
            menu.addMenuItem(item);
        addMenuFooter(menu, this.toolkit, 'Paramètres Bluetooth', openSettings);
        if (toggle) for (const signal of ['notify::checked', 'notify::icon-name', 'notify::visible', 'notify::reactive'])
            this.cleanup.add(disconnect(toggle, toggle.connect(signal, () => this.refresh())));
        if (this.client && deviceChangeSignal)
            this.cleanup.add(disconnect(this.client, this.client.connect(deviceChangeSignal, () => this.refresh())));
        if (this.client)
            this.cleanup.add(disconnect(this.client, this.client.connect('device-removed', () => this.refresh())));
        this.cleanup.add(disconnect(menu, menu.connect('open-state-changed', () => this.refresh())));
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
            this.headerIcon.icon_name = this.toggle.icon_name;
        }
        const devices: any[] = enabled ? Array.from(this.client?.getDevices?.() ?? []) : [];
        const connected = Array.from(devices.filter(device => device.connected));
        const available = Array.from(devices.filter(device => !device.connected && device.connectable !== false)).slice(0, 4);
        this.connectedSection.removeAll();
        for (const device of connected)
            this.connectedSection.addMenuItem(this._deviceRow(device));
        this.connectedTitle.visible = connected.length > 0;
        this.otherItem.menu.removeAll();
        for (const device of available)
            this.otherItem.menu.addMenuItem(this._deviceRow(device));
        this.otherItem.visible = available.length > 0;
        this.emptyRow.rowLabel.text = enabled ? 'Aucun appareil disponible' : 'Bluetooth désactivé';
        this.emptyRow.visible = !enabled || (connected.length === 0 && available.length === 0);
    }
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true; this.cleanup.dispose();
    }
}
