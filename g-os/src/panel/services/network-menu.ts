import {onChange} from '../../common/models/on-change.ts';
import {settleChildStyles} from '../../common/services/child-styles.ts';
import {rehearseMenu} from '../../common/services/menu-rehearsal.ts';
import {fold, unfold} from '../../common/services/unfold.ts';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import GLib from 'gi://GLib';
import {createMenuHeader, createMenuItem, createMenuRow, createMenuSwitchRow} from '../models/menu-layout.ts';
import {ResourceScope, afterNextRender, computed, signal, readTrafficCounters, rateText} from 'gnome-extension-framework/runtime';
import {alignMenuRows, expandHorizontally} from '../models/menu-rows.ts';
import {NativeMenuContent} from './native-menu-content.ts';
import {drawTrafficGraph, type TrafficSample, createTaskScheduler} from 'gnome-extension-framework/ui';
import {createNetworkMenuView} from '../components/network-menu-view.ts';
import {sharedNetwork, WifiShare} from './wifi-share.ts';

const isWifi = (title: string) => /wi-?fi|wifi/i.test(title);

/**
 * The network menu: the active connection, one line per network service (its switch, and a chevron that unfolds
 * the Shell's own device list under it), then the traffic of the last seconds. The body is `network-menu-view.gtpl`.
 */
export class NetworkStatusMenu {
    [key: string]: any;
    private readonly services = onChange();
    readonly lines = signal<any[]>([]);
    /** Whether the Wi-Fi network in use can be shared. */
    readonly shareable = signal(false);
    readonly trafficAvailable = signal(false);
    readonly rates = signal({down: '', up: ''});
    readonly trafficSamples = signal<readonly TrafficSample[]>([]);
    readonly trafficDrawing = computed(() => drawTrafficGraph(this.trafficSamples.get()));

    constructor(menu, icon, {toggles, openSettings, getClient, shareIcon, decorate}) {
        Object.assign(this, {menu, icon, openSettings, getClient});
        this.lastTraffic = null;
        this.samples = [];
        this.rehearsing = false;
        this.toggles = toggles.filter((entry, index, all) =>
            entry.toggle && all.findIndex(candidate => candidate.toggle === entry.toggle) === index);
        this.destroyed = false;
        this.cleanup = new ResourceScope();
        this.overviewSignals = new ResourceScope();
        this.toolkit = {St, Clutter, PopupMenu};

        this.header = createMenuHeader(this.toolkit, {iconName: 'network-offline-symbolic', title: 'Réseau',
            action: {label: 'Paramètres réseau', activate: () => {
                if (!this.destroyed)
                    this.openSettings?.();
            }}});
        menu.addMenuItem(this.header.item);
        const share = new WifiShare(decorate);
        this.cleanup.add(() => share.dispose());
        this.shareRow = createMenuRow(this.toolkit, {gicon: shareIcon, label: 'Partager le Wi-Fi par QR code',
            onActivate: () => {
                const network = sharedNetwork(this.getClient());
                this.menu.close();
                if (network) share.open(network);
            }});
        this.rootItem = createMenuItem(this.toolkit);
        this.rootItem.set_x_expand(true);
        // The body holds complete rows: the wrapper must not indent them a second time.
        this.rootItem.set_style('padding: 0;');
        this.rootItem.add_child(createNetworkMenuView(this));
        menu.addMenuItem(this.rootItem);
        this.showOverview();
        this._sampleTraffic();
        this._showTraffic();
        const tasks = createTaskScheduler();
        tasks.interval('traffic', 1000, () => this._sampleTraffic());
        this.cleanup.add(() => tasks.destroy());
        // The lists are unfolded for that time, without the search for networks that comes with it.
        rehearseMenu(menu, ready => {
            this.rehearsing = true;
            for (const line of this.lines.get())
                line.open.set(line.hasMenu);
            afterNextRender(() => {
                for (const line of this.lines.get())
                    line.shown.set(line.hasMenu);
                alignMenuRows(menu.box, Clutter);
                ready();
            });
            return () => {
                if (!menu.isOpen)
                    this._closeDetails();
                this.rehearsing = false;
            };
        });
        this.cleanup.connect(menu, 'open-state-changed', (_actor, open) => {
            if (this.destroyed)
                return;
            if (open) {
                this._showTraffic();
                this.showOverview();
            } else
                this._closeDetails();
        });
    }

    /** One line per visible service: the switch turns it on or off, the chevron unfolds its details. */
    _buildLines() {
        const previous = new Map(this.lines.get().map(line => [line.toggle, line.content]));
        this.lines.set(this.toggles.filter(({toggle}) => toggle.visible !== false).map(({toggle, title}, index) => {
            const {item, icon} = createMenuSwitchRow(this.toolkit, {
                iconName: toggle.icon_name || this._iconFor(title), label: title, checked: Boolean(toggle.checked)});
            expandHorizontally(item);
            item.setSensitive(toggle.reactive !== false);
            this.overviewSignals.connect(item, 'toggled', (_item, checked) => {
                if (!this.destroyed && checked !== Boolean(toggle.checked))
                    toggle.emit('clicked', 1);
            });
            const content = previous.get(toggle) ?? new NativeMenuContent(this.menu, null, {
                onOpen: () => {
                    if (!this.destroyed) {
                        toggle._startScanning?.();
                        toggle._reorderDeviceItems?.();
                    }
                },
                onClose: () => toggle._stopScanning?.(),
            });
            const line: any = {key: `${index}:${title}`, title, toggle, item, icon, content, wifi: isWifi(title),
                hasMenu: Boolean(toggle.menu), visible: signal(toggle.visible !== false), open: signal(false), shown: signal(false), unfolded: signal(false)};
            line.holderRef = holder => {
                content.holder = holder;
                const nativeHeader = toggle.menu?._header;
                line.nativeHeaderWasVisible = Boolean(nativeHeader?.visible);
                nativeHeader?.hide();
                content.mount(toggle.menu, !this.rehearsing);
            };
            for (const name of ['notify::checked', 'notify::visible', 'notify::reactive'])
                this.overviewSignals.connect(toggle, name, () => this.refresh());
            if (line.wifi) {
                for (const name of ['notify::subtitle', 'notify::icon-name'])
                    this.overviewSignals.connect(toggle, name, () => this._refreshConnectionCard());
            }
            return line;
        }));
    }

    toggleDetails(line) {
        if (this.destroyed || line.toggle.visible === false)
            return;
        const unfolded = !line.unfolded.get();
        for (const other of this.lines.get()) {
            if (other.unfolded.get())
                this._foldDetails(other);
        }
        if (!unfolded)
            return;
        line.unfolded.set(true);
        line.open.set(true);
        afterNextRender(() => {
            if (!line.open.get())
                return;
            const details = line.content.holder.get_parent();
            // Shown once all of it has its last states: the Shell finds their styles once, or knows them already.
            settleChildStyles(details);
            line.shown.set(true);
            unfold(details);
        });
    }

    _foldDetails(line) {
        line.unfolded.set(false);
        fold(line.content.holder.get_parent(), () => this._removeDetails(line));
    }

    scan(line) {
        if (!this.destroyed && line.open.get()) {
            line.toggle._startScanning?.();
            line.toggle._reorderDeviceItems?.();
        }
    }

    _closeDetails() {
        for (const line of this.lines.get()) {
            if (line.open.get())
                this._removeDetails(line);
        }
    }

    /** Gives the Shell its device list back before the details box goes away. */
    _removeDetails(line) {
        line.content.restore();
        if (line.nativeHeaderWasVisible)
            line.toggle.menu?._header?.show();
        line.nativeHeaderWasVisible = false;
        line.unfolded.set(false);
        line.shown.set(false);
        line.open.set(false);
    }

    _refreshConnectionCard() {
        this.shareable.set(sharedNetwork(this.getClient()) !== null);
        const active = this.toggles.find(({toggle}) => toggle.checked && toggle.visible !== false);
        if (!active) {
            this.header.update({title: 'Hors ligne', iconName: 'network-offline-symbolic',
                detail: this.toggles.some(({toggle}) => toggle.visible !== false)
                    ? 'Choisissez un réseau ou activez le Wi-Fi' : 'Aucun adaptateur réseau détecté'});
            return;
        }
        const wifi = isWifi(active.title);
        this.header.update({title: wifi ? (active.toggle.subtitle || 'Wi-Fi connecté') : active.title,
            detail: wifi ? 'Connecté en Wi-Fi' : 'Connecté', iconName: active.toggle.icon_name || this._iconFor(active.title)});
        for (const line of this.lines.get()) {
            if (line.wifi)
                line.icon.icon_name = line.toggle.icon_name || 'network-wireless-signal-none-symbolic';
        }
    }

    _sampleTraffic() {
        const counters = readTrafficCounters(GLib);
        this.trafficAvailable.set(Boolean(counters));
        if (!counters) {
            this.lastTraffic = null;
            this.samples = [];
            return;
        }
        const same = this.lastTraffic?.interfaces === counters.interfaces;
        const rates = same
            ? {rx: Math.max(0, counters.rx - this.lastTraffic.rx), tx: Math.max(0, counters.tx - this.lastTraffic.tx)}
            : {rx: 0, tx: 0};
        this.lastTraffic = counters;
        this.samples = [...(same ? this.samples : []), rates].slice(-36);
        if (this.menu.isOpen)
            this._showTraffic();
    }

    /** The last seconds are always kept, but only drawn while the menu is open. */
    _showTraffic() {
        const {rx = 0, tx = 0} = this.samples.at(-1) ?? {};
        this.trafficSamples.set(this.samples);
        this.rates.set({down: rateText(rx), up: rateText(tx)});
    }

    _iconFor(title) {
        const value = title.toLowerCase();
        if (value.includes('wi-fi') || value.includes('wifi'))
            return 'network-wireless-signal-good-symbolic';
        if (value.includes('ethernet') || value.includes('filaire'))
            return 'network-wired-symbolic';
        if (value.includes('vpn'))
            return 'network-vpn-symbolic';
        if (value.includes('mobile') || value.includes('cellulaire'))
            return 'network-cellular-signal-good-symbolic';
        return 'network-workgroup-symbolic';
    }

    showOverview() {
        if (this.destroyed)
            return;
        this._closeDetails();
        this.services(this.toggles.map(({toggle, title}) => [title, toggle.visible !== false]), () => {
            this.overviewSignals.dispose();
            this.overviewSignals = new ResourceScope();
            this._buildLines();
        });
        this.refresh();
    }

    refresh() {
        if (this.destroyed)
            return;
        for (const line of this.lines.get()) {
            line.item.setToggleState(Boolean(line.toggle.checked && line.toggle.visible !== false));
            line.item.setSensitive(line.toggle.reactive !== false);
            line.visible.set(line.toggle.visible !== false);
        }
        this._refreshConnectionCard();
        const source = this.toggles.find(({toggle}) => toggle.checked && toggle.icon_name) ??
            this.toggles.find(({toggle}) => toggle.icon_name);
        if (source)
            this.icon.icon_name = source.toggle.icon_name;
    }

    destroy() {
        if (this.destroyed)
            return;
        this.destroyed = true;
        this._closeDetails();
        this.overviewSignals.dispose();
        for (const line of this.lines.get())
            line.content.destroy();
        this.cleanup.dispose();
    }
}
