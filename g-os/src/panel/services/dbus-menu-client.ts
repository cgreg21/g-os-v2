import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';
import { DBUS_MENU_XML, decodeDbusMenuLayout } from './dbus-menu.ts';
import { DbusMenuModel } from './dbus-menu-model.ts';
import { DbusMenuActions } from './dbus-menu-actions.ts';

export class DbusMenuClient {
    [key: string]: any;
    constructor(bus, path, { timestamp}) {
        Object.assign(this, {bus, path, timestamp});
        this.nodes = new Map();
        this.model = new DbusMenuModel(this, 0);
        this.actions = new DbusMenuActions(this);
        this.token = new Gio.Cancellable();
        this.disposed = false;
        this.pending = false;
        this.dirty = false;
        this.proxy = null;
        this.signal = 0;
        this.cleanup = new ResourceScope();
        this.signature = '';
        const info = Gio.DBusNodeInfo.new_for_xml(DBUS_MENU_XML).interfaces[0];
        Gio.DBusProxy.new(Gio.DBus.session, Gio.DBusProxyFlags.DO_NOT_LOAD_PROPERTIES, info,
            bus, path, 'com.canonical.dbusmenu', this.token, (_source, result) => {
                try {
                    const proxy = Gio.DBusProxy.new_finish(result);
                    if (this.disposed) {
                        proxy.run_dispose?.();
                        return;
                    }
                    this.proxy = proxy;
                    this.signal = proxy.connect('g-signal', (_proxy, _sender, name) => {
                        if (['LayoutUpdated', 'ItemsPropertiesUpdated'].includes(name))
                            this.refresh();
                    });
                    this.cleanup.add(disconnect(proxy, this.signal));
                    this.refresh();
                } catch (error) {
                    if (!this.disposed) {
                        this.error = String(error);
                        console.error('G-OS DBusMenu proxy:', error);
                    }
                }
            });
    }

    refresh() {
        if (this.disposed || !this.proxy)
            return;
        if (this.pending) {
            this.dirty = true;
            return;
        }
        this.pending = true;
        this.proxy.call('GetLayout', new GLib.Variant('(iias)', [0, 8, []]),
            Gio.DBusCallFlags.NONE, 3000, this.token, (proxy, result) => {
                try {
                    const reply = proxy.call_finish(result);
                    if (!this.disposed && !this.dirty) {
                        if (reply.get_type_string() !== '(u(ia{sv}av))')
                            throw new Error('Unexpected DBusMenu GetLayout reply');
                        const [, layout] = reply.deep_unpack();
                        this._apply(layout);
                    }
                } catch (error) {
                    if (!this.disposed && !this.dirty) {
                        this.error = String(error);
                        console.error('G-OS DBusMenu layout:', error);
                        this._clearNodeModels();
                        this.nodes.clear();
                        this.signature = '';
                        this.model.items = [];
                        this.model.emit('items-changed');
                    }
                } finally {
                    this.pending = false;
                    if (this.dirty && !this.disposed) {
                        this.dirty = false;
                        this.refresh();
                    }
                }
            });
    }

    _clearNodeModels(nodes = this.nodes) {
        for (const node of nodes.values())
            node.model?.clear();
    }

    _apply(layout) {
        const {root, nodes} = decodeDbusMenuLayout(layout);
        const signature = JSON.stringify(root);
        if (signature === this.signature)
            return;
        this._clearNodeModels();
        const populate = node => {
            node.model = new DbusMenuModel(this, node.id,
                node.children.filter(child => child.properties.visible !== false));
            for (const child of node.children)
                populate(child);
        };
        populate(root);
        this.signature = signature;
        this.nodes = nodes;
        this.model.id = root.id;
        this.model.items = root.model.items;
        this.error = null;
        this.model.emit('items-changed');
    }

    aboutToShow(id) {
        if (!this.proxy || this.disposed)
            return;
        this.proxy.call('AboutToShow', new GLib.Variant('(i)', [id]),
            Gio.DBusCallFlags.NONE, 3000, this.token, (proxy, result) => {
                try {
                    const [update] = proxy.call_finish(result).deep_unpack();
                    if (update && !this.disposed)
                        this.refresh();
                } catch (error) {
                    if (!this.disposed)
                        console.error('G-OS DBusMenu AboutToShow:', error);
                }
            });
    }

    event(id) {
        if (!this.proxy || this.disposed)
            return;
        this.proxy.call('Event', new GLib.Variant('(isvu)',
            [id, 'clicked', new GLib.Variant('i', 0), this.timestamp() >>> 0]),
        Gio.DBusCallFlags.NONE, 3000, this.token, (proxy, result) => {
            try { proxy.call_finish(result); } catch (error) {
                if (!this.disposed)
                    console.error('G-OS DBusMenu event:', error);
            }
        });
    }

    destroy() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.token.cancel();
        this.cleanup.dispose();
        this.signal = 0;
        this.proxy?.run_dispose?.();
        this.proxy = null;
        this._clearNodeModels();
        this.nodes.clear();
        this.model.items = [];
        this.model.clear();
        this.actions.clear();
    }
}
