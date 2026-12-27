import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { dbusProxy, ResourceScope } from 'gnome-extension-framework/runtime';
import { DBUS_MENU_XML, decodeDbusMenuLayout } from './dbus-menu.ts';
import { MenuTreeClient } from './menu-tree-client.ts';

/** The menus an application gives on the session bus with DBusMenu: Qt and Electron, and the tray icons. */
export class DbusMenuClient extends MenuTreeClient {
    [key: string]: any;
    constructor(bus, path, { timestamp}) {
        super();
        Object.assign(this, {bus, path, timestamp});
        this.pending = false;
        this.dirty = false;
        this.proxy = null;
        this.cleanup = new ResourceScope();
        dbusProxy(Gio, {
            name: bus, path, interface: 'com.canonical.dbusmenu', xml: DBUS_MENU_XML, flags: Gio.DBusProxyFlags.DO_NOT_LOAD_PROPERTIES,
        }, this.cleanup).then(proxy => {
            this.proxy = proxy;
            this.cleanup.connect(proxy, 'g-signal', (_proxy, _sender, name) => {
                if (['LayoutUpdated', 'ItemsPropertiesUpdated'].includes(name))
                    this.refresh();
            });
            this.refresh();
        }).catch(error => {
            if (!this.disposed) {
                this.error = String(error);
                console.error('G-OS DBusMenu proxy:', error);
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
                // The proxy is gone with the client: it cannot even give the answer.
                if (this.disposed)
                    return;
                try {
                    const reply = proxy.call_finish(result);
                    if (!this.disposed && !this.dirty) {
                        if (reply.get_type_string() !== '(u(ia{sv}av))')
                            throw new Error('Unexpected DBusMenu GetLayout reply');
                        const [, layout] = reply.deep_unpack();
                        this.apply(decodeDbusMenuLayout(layout).root);
                        this.error = null;
                    }
                } catch (error) {
                    if (!this.disposed && !this.dirty) {
                        this.error = String(error);
                        console.error('G-OS DBusMenu layout:', error);
                        this.clearTree();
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

    aboutToShow(id) {
        if (!this.proxy || this.disposed)
            return;
        this.proxy.call('AboutToShow', new GLib.Variant('(i)', [id]),
            Gio.DBusCallFlags.NONE, 3000, this.token, (proxy, result) => {
                if (this.disposed)
                    return;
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
            if (this.disposed)
                return;
            try { proxy.call_finish(result); } catch (error) {
                if (!this.disposed)
                    console.error('G-OS DBusMenu event:', error);
            }
        });
    }

    destroy() {
        if (this.disposed)
            return;
        super.destroy();
        this.cleanup.dispose();
        this.proxy = null;
    }
}
