import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {addMenuFooter, createMenuHeader, createMenuRow, createMenuSection} from '../models/menu-layout.ts';
import { ResourceScope, signal, disconnect } from 'gnome-extension-framework/runtime';
import {createPowerProfiles, type PowerProfileChoice} from '../components/power-profiles.ts';

export class BatteryStatusMenu {
    [key: string]: any;
    readonly profileChoices = signal<readonly PowerProfileChoice[]>([]);
    constructor(menu, icon, {powerToggle, profiles, deviceClient, batteryKind, levelLabel, showLevel = false, openSettings}) {
        this.menu = menu; this.icon = icon; this.levelLabel = levelLabel; this.showLevel = showLevel;
        this.powerToggle = powerToggle; this.proxy = powerToggle?._proxy;
        this.profiles = profiles; this.deviceClient = deviceClient; this.batteryKind = batteryKind;
        this.devices = []; this.destroyed = false; this.cleanup = new ResourceScope();
        this.deviceConnections = new Map();
        this.toolkit = {St, Clutter, PopupMenu};
        // The header carries the charge level; the state line under it gives the remaining time.
        const header = createMenuHeader(this.toolkit, {iconName: 'battery-missing-symbolic', title: 'Batterie'});
        this.batteryIcon = header.icon;
        this.percentage = header.detail;
        this.percentage.text = '—';
        menu.addMenuItem(header.item);
        const stateRow = createMenuRow(this.toolkit, {label: ''});
        this.state = stateRow.rowLabel;
        menu.addMenuItem(stateRow);

        this.profileHeading = createMenuSection(this.toolkit, 'Mode d’alimentation');
        menu.addMenuItem(this.profileHeading);
        // One row of side-by-side choices: the three power modes are a single setting.
        const profilesItem = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        profilesItem.setOrnament?.(PopupMenu.Ornament?.HIDDEN);
        profilesItem.add_child(createPowerProfiles(this));
        this.profilesItem = profilesItem;
        menu.addMenuItem(profilesItem);

        this.deviceHeading = createMenuSection(this.toolkit, 'Périphériques');
        menu.addMenuItem(this.deviceHeading);
        this.deviceItems = new PopupMenu.PopupMenuSection();
        menu.addMenuItem(this.deviceItems);
        addMenuFooter(menu, this.toolkit, 'Paramètres d’alimentation', openSettings);
        if (this.proxy)
            this.cleanup.connect(this.proxy, 'g-properties-changed', () => this.refresh());
        if (profiles?._proxy)
            this.cleanup.connect(profiles._proxy, 'g-properties-changed', () => this._buildProfiles());
        if (deviceClient) {
            try { this.devices = deviceClient.get_devices2() ?? []; } catch { this.devices = []; }
            this.cleanup.connect(deviceClient, 'device-added', (_client, device) => {
                if (!this.destroyed && !this.devices.includes(device)) this.devices.push(device);
                this.refresh();
            });
            this.cleanup.connect(deviceClient, 'device-removed', (_client, path) => {
                if (this.destroyed) return;
                this.devices = this.devices.filter(device => device.get_object_path() !== path);
                this.refresh();
            });
        }
        this.cleanup.connect(menu, 'open-state-changed', () => this.refresh());
        this._buildProfiles(); this.refresh();
    }
    _buildProfiles() {
        if (this.destroyed) return;
        const proxy = this.profiles?._proxy;
        // Short names so the three positions fit side by side, ordered from thrifty to fast.
        const positions = {'power-saver': 'Économie', balanced: 'Équilibré', performance: 'Performance'};
        const items = this.profiles?._profileItems;
        const choices = Object.keys(positions).filter(profile => items?.has?.(profile)).map(profile => ({
            profile, label: positions[profile], active: proxy?.ActiveProfile === profile,
            accessibleName: items.get(profile).label?.text || positions[profile],
        }));
        this.profileChoices.set(choices);
        this.profilesItem.visible = choices.length > 0;
        this.profileHeading.visible = choices.length > 0;
    }
    pickProfile(profile) {
        const proxy = this.profiles?._proxy;
        if (!this.destroyed && proxy) proxy.ActiveProfile = profile;
    }
    refresh() {
        if (this.destroyed) return;
        const batteries = this.syncDevices();
        const primary = batteries.find(device => device.power_supply) ?? batteries[0];
        const proxy = this.proxy;
        const proxyLevel = proxy?.IsPresent ? Number(proxy.Percentage) : Number.NaN;
        const level = Number.isFinite(proxyLevel) ? proxyLevel : primary ? Number(primary.percentage) : Number.NaN;
        if (this.levelLabel) {
            this.levelLabel.text = Number.isFinite(level) ? `${Math.round(level)}%` : '';
            this.levelLabel.visible = this.showLevel && Number.isFinite(level);
        }
        this.deviceHeading.visible = batteries.length > 0;
        this.deviceItems.removeAll();
        for (const device of batteries) {
            this.deviceItems.addMenuItem(createMenuRow(this.toolkit, {
                iconName: device.icon_name || 'battery-good-symbolic',
                label: [device.vendor, device.model].filter(Boolean).join(' ') || 'Périphérique',
                trailing: `${Math.round(Number(device.percentage) || 0)} %`,
            }));
        }
        if (!proxy?.IsPresent) {
            this.percentage.text = Number.isFinite(level) ? `${Math.round(level)} %` : '—';
            this.state.text = Number.isFinite(level) ? 'Batterie' : 'Aucune batterie détectée · sur secteur';
            this.batteryIcon.icon_name = primary?.icon_name || 'battery-missing-symbolic';
            if (!batteries.length) this.icon.icon_name = 'battery-missing-symbolic';
            return;
        }
        this.percentage.text = `${Math.round(proxy.Percentage)} %`;
        const states = ['État inconnu', 'En charge', 'Sur batterie', 'Batterie vide', 'Charge complète', 'Charge en attente', 'Décharge en attente'];
        const seconds = proxy.State === 1 ? proxy.TimeToFull : proxy.State === 2 ? proxy.TimeToEmpty : 0;
        const minutes = Math.max(0, Math.round(Number(seconds) / 60));
        const time = minutes > 0 ? ` · ${Math.floor(minutes / 60)} h ${minutes % 60} min` : '';
        this.state.text = `${states[proxy.State] ?? states[0]}${time}`;
        const percentage = Number(proxy.Percentage);
        const levelName = proxy.State === 3 ? 'empty' : percentage >= 95 ? 'full' : percentage >= 60 ? 'good'
            : percentage >= 20 ? 'caution' : percentage > 0 ? 'low' : 'empty';
        const fallback = proxy.State === 4 ? 'battery-full-charged-symbolic'
            : `battery-${levelName}${proxy.State === 1 ? '-charging' : ''}-symbolic`;
        this.icon.icon_name = proxy.IconName || fallback;
        this.batteryIcon.icon_name = proxy.IconName || fallback;
    }
    syncDevices() {
        if (this.destroyed) return [];
        const candidates = this.devices.filter(device => device.kind === this.batteryKind || device.is_rechargeable);
        const batteries = candidates.filter(device => device.is_present);
        const current = new Set(candidates);
        for (const [device, cleanup] of this.deviceConnections) {
            if (current.has(device)) continue;
            cleanup.dispose(); this.deviceConnections.delete(device);
        }
        for (const device of batteries) {
            if (this.deviceConnections.has(device)) continue;
            const cleanup = new ResourceScope();
            for (const signal of ['notify::percentage', 'notify::state', 'notify::is-present', 'notify::kind',
                'notify::model', 'notify::vendor', 'notify::icon-name', 'notify::time-to-empty', 'notify::time-to-full'])
                cleanup.connect(device, signal, () => this.refresh());
            this.deviceConnections.set(device, cleanup);
        }
        return batteries;
    }
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true; this.cleanup.dispose();
        for (const cleanup of this.deviceConnections.values()) cleanup.dispose();
        this.deviceConnections.clear(); this.devices = [];
        this.deviceClient?.dispose?.();
    }
}
