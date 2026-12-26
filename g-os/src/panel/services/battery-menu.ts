import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {createMenuCard, createMenuHeader, createMenuRow, createMenuSection, createMenuTilesItem} from '../models/menu-layout.ts';
import { ResourceScope, signal } from 'gnome-extension-framework/runtime';
import {createMenuGauge, type GaugeState} from '../components/menu-gauge.ts';
import type {MenuTile} from '../components/menu-tiles.ts';
import {onChange} from '../../common/models/on-change.ts';

/** From thrifty to fast, with names short enough to sit side by side. */
const PROFILES = {'power-saver': 'Économie', balanced: 'Équilibré', performance: 'Rapide'};

/** The kind of a battery, for UPower. */
const BATTERY = 2;

export class BatteryStatusMenu {
    [key: string]: any;
    readonly profileTiles = signal<readonly MenuTile[]>([]);
    readonly gauge = signal<GaugeState>({level: null, icon: 'battery-missing-symbolic', warns: 'low'});
    private readonly rows = onChange();
    constructor(menu, icon, {powerToggle, profiles, devices, levelLabel, showLevel = false, openSettings}) {
        this.menu = menu; this.icon = icon; this.levelLabel = levelLabel; this.showLevel = showLevel;
        this.powerToggle = powerToggle; this.proxy = powerToggle?._proxy;
        this.profiles = profiles; this.devices = devices; this.destroyed = false; this.cleanup = new ResourceScope();
        this.toolkit = {St, Clutter, PopupMenu};
        this.header = createMenuHeader(this.toolkit, {picture: createMenuGauge(this.gauge), title: 'Batterie',
            action: {label: 'Paramètres d’alimentation', activate: openSettings}});
        menu.addMenuItem(this.header.item);

        this.profilesItem = createMenuTilesItem(this.toolkit, this.profileTiles);
        menu.addMenuItem(this.profilesItem);

        this.deviceHeading = createMenuSection(this.toolkit, 'Accessoires');
        menu.addMenuItem(this.deviceHeading);
        this.deviceItems = createMenuCard(this.toolkit);
        menu.addMenuItem(this.deviceItems);
        if (this.proxy)
            this.cleanup.connect(this.proxy, 'g-properties-changed', () => this.refresh());
        if (profiles?._proxy)
            this.cleanup.connect(profiles._proxy, 'g-properties-changed', () => this._buildProfiles());
        this.cleanup.add(() => devices.dispose());
        devices.connect('changed', () => this.refresh());
        this.cleanup.connect(menu, 'open-state-changed', (_menu, open) => { if (open) this.refresh(); });
        this._buildProfiles(); this.refresh();
    }
    setShowLevel(shown) {
        if (this.showLevel === shown) return;
        this.showLevel = shown;
        this.refresh();
    }
    _buildProfiles() {
        if (this.destroyed) return;
        const active = this.profiles?._proxy?.ActiveProfile;
        const items = this.profiles?._profileItems;
        this.profileTiles.set(Object.keys(PROFILES).filter(profile => items?.has?.(profile)).map(profile => ({
            key: profile, label: PROFILES[profile], iconName: `power-profile-${profile}-symbolic`, active: active === profile,
            accessibleName: `Mode d’alimentation : ${items.get(profile).label?.text || PROFILES[profile]}`,
            activate: () => this.pickProfile(profile),
        })));
        this.profilesItem.visible = this.profileTiles.get().length > 0;
    }
    pickProfile(profile) {
        const proxy = this.profiles?._proxy;
        if (!this.destroyed && proxy) proxy.ActiveProfile = profile;
    }
    refresh() {
        if (this.destroyed) return;
        const batteries = this.devices.list.filter(device => device.is_present && (device.kind === BATTERY || device.is_rechargeable));
        const primary = batteries.find(device => device.power_supply) ?? batteries[0];
        const proxy = this.proxy;
        const proxyLevel = proxy?.IsPresent ? Number(proxy.Percentage) : Number.NaN;
        const level = Number.isFinite(proxyLevel) ? proxyLevel : primary ? Number(primary.percentage) : Number.NaN;
        if (this.levelLabel) {
            this.levelLabel.text = Number.isFinite(level) ? `${Math.round(level)}%` : '';
            this.levelLabel.visible = this.showLevel && Number.isFinite(level);
        }
        // The battery of the computer is the one of the header.
        const accessories = batteries.filter(device => device !== primary).map(device => ({
            iconName: device.icon_name || 'battery-good-symbolic',
            label: [device.vendor, device.model].filter(Boolean).join(' ') || 'Périphérique',
            trailing: `${Math.round(Number(device.percentage) || 0)} %`,
        }));
        this.deviceHeading.visible = this.deviceItems.box.visible = accessories.length > 0;
        this.rows(accessories, () => {
            this.deviceItems.removeAll();
            for (const accessory of accessories)
                this.deviceItems.addMenuItem(createMenuRow(this.toolkit, accessory));
        });
        if (!proxy?.IsPresent) {
            this.header.update(Number.isFinite(level) ? {value: `${Math.round(level)} %`, detail: 'Batterie'}
                : {value: '', detail: 'Aucune batterie détectée · sur secteur'});
            this.gauge.set({level: Number.isFinite(level) ? level : null, icon: primary?.icon_name || 'battery-missing-symbolic', warns: 'low'});
            if (!batteries.length) this.icon.icon_name = 'battery-missing-symbolic';
            return;
        }
        const states = ['État inconnu', 'En charge', 'Sur batterie', 'Batterie vide', 'Charge complète', 'Charge en attente', 'Décharge en attente'];
        const seconds = proxy.State === 1 ? proxy.TimeToFull : proxy.State === 2 ? proxy.TimeToEmpty : 0;
        const minutes = Math.max(0, Math.round(Number(seconds) / 60));
        const time = minutes > 0 ? ` · ${Math.floor(minutes / 60)} h ${minutes % 60} min` : '';
        this.header.update({value: `${Math.round(proxy.Percentage)} %`, detail: `${states[proxy.State] ?? states[0]}${time}`});
        const percentage = Number(proxy.Percentage);
        const levelName = proxy.State === 3 ? 'empty' : percentage >= 95 ? 'full' : percentage >= 60 ? 'good'
            : percentage >= 20 ? 'caution' : percentage > 0 ? 'low' : 'empty';
        const fallback = proxy.State === 4 ? 'battery-full-charged-symbolic'
            : `battery-${levelName}${proxy.State === 1 ? '-charging' : ''}-symbolic`;
        this.icon.icon_name = proxy.IconName || fallback;
        this.gauge.set({level: percentage, icon: proxy.IconName || fallback, warns: proxy.State === 1 ? 'never' : 'low'});
    }
    destroy() {
        if (this.destroyed) return;
        this.destroyed = true; this.cleanup.dispose();
    }
}
