import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import GLib from 'gi://GLib';
import {addMenuFooter, createMenuHeader, createMenuRow, createMenuSwitchRow} from '../models/menu-layout.ts';
import {ResourceScope, computed, signal, readTrafficCounters} from 'gnome-extension-framework/runtime';
import {rateText} from '../../core/models/rate.ts';
import {expandHorizontally} from '../models/menu-rows.ts';
import {NativeMenuContent} from './native-menu-content.ts';
import {drawTrafficGraph, type TrafficSample} from 'gnome-extension-framework/ui';
import {createNetworkMenuView} from '../components/network-menu-view.ts';
import {sharedNetwork, WifiShare} from './wifi-share.ts';
import {createGLibTaskScheduler} from '../../core/services/glib-task-scheduler.ts';

const isWifi = (title: string) => /wi-?fi|wifi/i.test(title);

/**
 * The network menu: the active connection, one line per network service (its switch, and a chevron that unfolds
 * the Shell's own device list under it), then the traffic. The body is `network-menu-view.gtpl`.
 */
export class NetworkStatusMenu {
    [key: string]: any;
    readonly lines = signal<any[]>([]);
    /** Whether the Wi-Fi network in use can be shared. */
    readonly shareable = signal(false);
    readonly trafficAvailable = signal(false);
    readonly trafficExpanded = signal(false);
    readonly trafficSamples = signal<readonly TrafficSample[]>([]);
    readonly trafficDrawing = computed(() => drawTrafficGraph(this.trafficSamples.get()));

    constructor(menu, icon, {toggles, openSettings, getClient, shareIcon, decorate}) {
        Object.assign(this, {menu, icon, openSettings, getClient});
        this.lastTraffic = null;
        this.trafficRates = {rx: 0, tx: 0};
        this.toggles = toggles.filter((entry, index, all) =>
            entry.toggle && all.findIndex(candidate => candidate.toggle === entry.toggle) === index);
        this.destroyed = false;
        this.cleanup = new ResourceScope();
        this.overviewSignals = new ResourceScope();
        this.toolkit = {St, Clutter, PopupMenu};

        menu.addMenuItem(createMenuHeader(this.toolkit, {iconName: 'network-workgroup-symbolic', title: 'Réseau'}).item);
        this.connectionCard = createMenuRow(this.toolkit, {iconName: 'network-offline-symbolic', label: 'Aucune connexion active', detail: ''});
        const share = new WifiShare(decorate);
        this.cleanup.add(() => share.dispose());
        this.shareRow = createMenuRow(this.toolkit, {iconName: 'network-wireless-symbolic', label: 'Partager le Wi-Fi par QR code',
            onActivate: () => {
                const network = sharedNetwork(this.getClient());
                this.menu.close();
                if (network) share.open(network);
            }});
        this.shareRow.rowIcon.gicon = shareIcon;
        // The rates stay readable at a glance; the curve unfolds on demand.
        this.trafficRow = createMenuRow(this.toolkit, {
            iconName: 'network-transmit-receive-symbolic', label: 'Débit', trailing: '↓ 0 o/s     ↑ 0 o/s',
            accessibleName: 'Afficher ou masquer le graphique de débit',
            onActivate: () => this.trafficExpanded.set(!this.trafficExpanded.get()),
        });
        this.rootItem = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        this.rootItem.set_x_expand(true);
        // The body holds complete rows: the wrapper must not indent them a second time.
        this.rootItem.setOrnament?.(PopupMenu.Ornament?.HIDDEN);
        this.rootItem.set_style?.('padding: 0;');
        this.rootItem.add_child(createNetworkMenuView(this));
        menu.addMenuItem(this.rootItem);
        addMenuFooter(menu, this.toolkit, 'Paramètres réseau', () => {
            if (!this.destroyed)
                this.openSettings?.();
        });
        this.showOverview();
        this._sampleTraffic();
        const tasks = createGLibTaskScheduler();
        tasks.interval('traffic', 1000, () => this._sampleTraffic());
        this.cleanup.add(() => tasks.destroy());
        this.cleanup.connect(menu, 'open-state-changed', (_actor, open) => {
            if (this.destroyed)
                return;
            if (open)
                this.showOverview();
            else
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
                hasMenu: Boolean(toggle.menu), visible: signal(toggle.visible !== false), open: signal(false)};
            line.holderRef = holder => {
                content.holder = holder;
                const nativeHeader = toggle.menu?._header;
                line.nativeHeaderWasVisible = Boolean(nativeHeader?.visible);
                nativeHeader?.hide();
                content.mount(toggle.menu, true);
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
        const wasOpen = line.open.get();
        this._closeDetails();
        if (!wasOpen)
            line.open.set(true);
    }

    scan(line) {
        if (!this.destroyed && line.open.get()) {
            line.toggle._startScanning?.();
            line.toggle._reorderDeviceItems?.();
        }
    }

    /** Gives the Shell its device list back before the details box goes away. */
    _closeDetails() {
        for (const line of this.lines.get()) {
            if (!line.open.get())
                continue;
            line.content.restore();
            if (line.nativeHeaderWasVisible)
                line.toggle.menu?._header?.show();
            line.nativeHeaderWasVisible = false;
            line.open.set(false);
        }
    }

    _refreshConnectionCard() {
        this.shareable.set(sharedNetwork(this.getClient()) !== null);
        const card = this.connectionCard;
        const active = this.toggles.find(({toggle}) => toggle.checked && toggle.visible !== false);
        if (!active) {
            card.rowLabel.text = 'Aucune connexion active';
            card.rowDetail.text = this.toggles.some(({toggle}) => toggle.visible !== false)
                ? 'Choisissez un réseau ou activez le Wi-Fi' : 'Aucun adaptateur réseau détecté';
            card.rowIcon.icon_name = 'network-offline-symbolic';
            return;
        }
        const wifi = isWifi(active.title);
        card.rowLabel.text = wifi ? (active.toggle.subtitle || 'Wi-Fi connecté') : active.title;
        card.rowDetail.text = wifi ? 'Connecté en Wi-Fi' : 'Connecté';
        card.rowIcon.icon_name = active.toggle.icon_name || this._iconFor(active.title);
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
            this.trafficRates = {rx: 0, tx: 0};
            this.trafficSamples.set([]);
            return;
        }
        const same = this.lastTraffic?.interfaces === counters.interfaces;
        this.trafficRates = same
            ? {rx: Math.max(0, counters.rx - this.lastTraffic.rx), tx: Math.max(0, counters.tx - this.lastTraffic.tx)}
            : {rx: 0, tx: 0};
        this.lastTraffic = counters;
        this.trafficSamples.set([...(same ? this.trafficSamples.get() : []), this.trafficRates].slice(-36));
        this.trafficRow.rowTrailing.text = `↓ ${rateText(this.trafficRates.rx)}     ↑ ${rateText(this.trafficRates.tx)}`;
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
        this.overviewSignals.dispose();
        this.overviewSignals = new ResourceScope();
        this._buildLines();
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
