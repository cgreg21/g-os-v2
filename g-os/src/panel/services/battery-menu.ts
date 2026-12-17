import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {addMenuFooter, createMenuHeader, createMenuRow, createMenuSection} from '../models/menu-layout.ts';
import { ResourceScope, signal } from 'gnome-extension-framework/runtime';
import {createPowerProfiles, type PowerProfileChoice} from '../components/power-profiles.ts';
import { disconnect } from 'gnome-extension-framework/runtime';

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
            this.cleanup.add(disconnect(this.proxy, this.proxy.connect('g-properties-changed', () => this.refresh())));
        if (profiles?._proxy)
            this.cleanup.add(disconnect(profiles._proxy, profiles._proxy.connect('g-properties-changed', () => this._buildProfiles())));
        if (deviceClient) {
            try { this.devices = deviceClient.get_devices2() ?? []; } catch { this.devices = []; }
            this.cleanup.add(disconnect(deviceClient, deviceClient.connect('device-added', (_client, device) => {
                if (!this.destroyed && !this.devices.includes(device)) this.devices.push(device);
                this.refresh();
            })));
            this.cleanup.add(disconnect(deviceClient, deviceClient.connect('device-removed', (_client, path) => {
                if (this.destroyed) return;
                this.devices = this.devices.filter(device => device.get_object_path() !== path);
                this.refresh();
            })));
        }
        this.cleanup.add(disconnect(menu, menu.connect('open-state-changed', () => this.refresh())));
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
                cleanup.add(disconnect(device, device.connect(signal, () => this.refresh())));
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

export function createPowerDeviceClient(Gio) {
    const devices = new Map();
    const handlers = new Map();
    let nextHandler = 0;
    const emit = (signal, ...args) => {
        if (disposed)
            return;
        for (const [name, callback] of handlers.values()) {
            if (name === signal)
                callback(client, ...args);
        }
    };
    const createDevice = objectPath => {
        const proxy = Gio.DBusProxy.new_for_bus_sync(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null,
            'org.freedesktop.UPower', objectPath, 'org.freedesktop.UPower.Device', null);
        const properties = {
            kind: 'Type', is_present: 'IsPresent', is_rechargeable: 'IsRechargeable', percentage: 'Percentage',
            state: 'State', vendor: 'Vendor', model: 'Model', power_supply: 'PowerSupply', native_path: 'NativePath',
            icon_name: 'IconName', time_to_full: 'TimeToFull', time_to_empty: 'TimeToEmpty',
        };
        const device = {
            get_object_path: () => objectPath,
            connect(signal, callback) {
                const property = properties[signal.slice('notify::'.length).replaceAll('-', '_')];
                return proxy.connect('g-properties-changed', (_proxy, changed, invalidated) => {
                    if (changed.lookup_value(property, null) || invalidated.includes(property))
                        callback(device);
                });
            },
            disconnect: id => proxy.disconnect(id),
            dispose: () => proxy.run_dispose?.(),
        };
        for (const [name, property] of Object.entries(properties)) {
            Object.defineProperty(device, name, {get: () => proxy.get_cached_property(property)?.deep_unpack()});
        }
        return device;
    };
    const client = {
        get_devices2: () => [...devices.values()],
        connect(signal, callback) {
            const id = ++nextHandler;
            handlers.set(id, [signal, callback]);
            return id;
        },
        disconnect: id => handlers.delete(id),
        dispose() {
            if (disposed)
                return;
            disposed = true;
            if (rootSignal && root)
                root.disconnect(rootSignal);
            rootSignal = 0;
            for (const device of devices.values())
                device.dispose?.();
            devices.clear();
            handlers.clear();
            root?.run_dispose?.();
        },
    };
    let root;
    let rootSignal;
    let disposed = false;
    try {
        root = Gio.DBusProxy.new_for_bus_sync(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null,
            'org.freedesktop.UPower', '/org/freedesktop/UPower', 'org.freedesktop.UPower', null);
        const add = objectPath => {
            if (disposed || devices.has(objectPath))
                return;
            try {
                const device = createDevice(objectPath);
                devices.set(objectPath, device);
                emit('device-added', device);
            } catch {}
        };
        rootSignal = root.connect('g-signal', (_proxy, _sender, signal, parameters) => {
            if (disposed)
                return;
            const [objectPath] = parameters.deep_unpack();
            if (signal === 'DeviceAdded')
                add(objectPath);
            else if (signal === 'DeviceRemoved') {
                const device = devices.get(objectPath);
                if (!device)
                    return;
                devices.delete(objectPath);
                emit('device-removed', objectPath);
                device.dispose?.();
            }
        });
        for (const objectPath of root.call_sync('EnumerateDevices', null, Gio.DBusCallFlags.NONE, -1, null)
            .deep_unpack()[0]) {
            try { devices.set(objectPath, createDevice(objectPath)); } catch {}
        }
    } catch {
        if (rootSignal && root)
            root.disconnect(rootSignal);
        rootSignal = 0;
        for (const device of devices.values())
            device.dispose?.();
        devices.clear();
        root?.run_dispose?.();
        root = null;
    }
    return client;
}
