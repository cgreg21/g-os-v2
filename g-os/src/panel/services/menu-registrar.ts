import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import {MenuSignals} from './menu-signals.ts';
import { dbusProxy, ResourceScope } from 'gnome-extension-framework/runtime';
import { pickMenu, sameApplication } from '../models/process-match.ts';
import { busProcess, windowProcess } from './process-identity.ts';

export const REGISTRAR_NAME = 'com.canonical.AppMenu.Registrar';
export const REGISTRAR_PATH = '/com/canonical/AppMenu/Registrar';
export const REGISTRAR_XML = `<node><interface name="com.canonical.AppMenu.Registrar">
<method name="RegisterWindow"><arg type="u" direction="in"/><arg type="o" direction="in"/></method>
<method name="UnregisterWindow"><arg type="u" direction="in"/></method>
<method name="GetMenuForWindow"><arg type="u" direction="in"/><arg type="s" direction="out"/><arg type="o" direction="out"/></method>
<method name="GetMenus"><arg type="a(uso)" direction="out"/></method>
<signal name="WindowRegistered"><arg type="u"/><arg type="s"/><arg type="o"/></signal>
<signal name="WindowUnregistered"><arg type="u"/></signal>
</interface></node>`;

export class DbusMenuRegistrar extends MenuSignals {
    constructor() {
        super();
        this.entries = new Map();
        // Process of each application that registered a menu, by its name on the bus.
        this.processes = new Map();
        this.owner = 0;
        this.subscription = 0;
        this.cleanup = new ResourceScope();
        this.externalCleanup = new ResourceScope();
        this.exported = null;
        this.external = null;
        this.externalPending = false;
        this.ownerGeneration = 0;
        this.token = new Gio.Cancellable();
        this.ownsName = false;
        this.disposed = false;
    }

    start() {
        if (this.subscription || this.disposed)
            return;
        this.subscription = Gio.DBus.session.signal_subscribe('org.freedesktop.DBus', 'org.freedesktop.DBus',
            'NameOwnerChanged', '/org/freedesktop/DBus', null, Gio.DBusSignalFlags.NONE,
            (_connection, _sender, _path, _iface, _signal, parameters) => {
                const [name, , current] = parameters.deep_unpack<any>();
                if (!current)
                    this._dropSender(name);
                if (name === REGISTRAR_NAME && !this.ownsName) {
                    this.ownerGeneration++;
                    this._stopExternal();
                    this._clearEntries();
                    if (current)
                        this._followExternal();
                    else if (!this.owner)
                        this._own();
                }
            });
        this.cleanup.add(() => Gio.DBus.session.signal_unsubscribe(this.subscription));
        const ownerGeneration = this.ownerGeneration;
        Gio.DBus.session.call('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus',
            'NameHasOwner', new GLib.Variant('(s)', [REGISTRAR_NAME]), null, Gio.DBusCallFlags.NONE,
            3000, this.token, (connection, result) => {
                try {
                    const [exists] = connection!.call_finish(result).deep_unpack<any>();
                    if (this.disposed || ownerGeneration !== this.ownerGeneration)
                        return;
                    if (exists)
                        this._followExternal();
                    else
                        this._own();
                } catch (error) {
                    if (!this.disposed)
                        console.error('G-OS AppMenu registrar owner:', error);
                }
            });
    }

    _own() {
        if (this.disposed || this.owner)
            return;
        this.owner = Gio.bus_own_name_on_connection(Gio.DBus.session, REGISTRAR_NAME,
            Gio.BusNameOwnerFlags.NONE, () => {
                if (this.disposed)
                    return;
                this._stopExternal();
                this._clearEntries();
                this.exported = Gio.DBusExportedObject.wrapJSObject(REGISTRAR_XML, this._implementation());
                this.exported.export(Gio.DBus.session, REGISTRAR_PATH);
                this.ownsName = true;
            }, () => {
                if (this.disposed)
                    return;
                this.ownsName = false;
                this.exported?.unexport();
                this.exported = null;
                this._clearEntries();
                this._followExternal();
            });
    }

    _valid(windowId, bus, path) {
        return Number.isInteger(windowId) && windowId > 0 && windowId <= 0xffffffff &&
            typeof bus === 'string' && Gio.dbus_is_name(bus) &&
            typeof path === 'string' && GLib.Variant.is_object_path(path);
    }

    register(windowId, bus, path, external = false) {
        if (this.disposed || !this._valid(windowId, bus, path) || this.entries.size >= 512 && !this.entries.has(windowId))
            throw new Error('Invalid AppMenu registration');
        const previous = this.entries.get(windowId);
        if (previous && previous.bus !== bus && !external)
            throw new Error('Window menu belongs to another D-Bus client');
        if (previous?.bus === bus && previous.path === path)
            return;
        this.entries.set(windowId, Object.freeze({windowId, bus, path}));
        if (this.ownsName)
            this.exported?.emit_signal('WindowRegistered', new GLib.Variant('(uso)', [windowId, bus, path]));
        this.emit('changed', windowId);
        this._identify(bus);
    }

    /** A Wayland window has no number known by everyone: its menu is found by its process. */
    async _identify(bus) {
        if (this.processes.has(bus))
            return;
        this.processes.set(bus, null);
        const process = await busProcess(Gio.DBus.session, bus);
        if (this.disposed || !this.processes.has(bus))
            return;
        this.processes.set(bus, process);
        this.emit('changed', 0);
    }

    unregister(windowId, bus) {
        const entry = this.entries.get(windowId);
        if (!entry)
            return;
        if (entry.bus !== bus)
            throw new Error('Window menu belongs to another D-Bus client');
        this.entries.delete(windowId);
        if (this.ownsName)
            this.exported?.emit_signal('WindowUnregistered', new GLib.Variant('(u)', [windowId]));
        this.emit('changed', windowId);
    }

    _dropSender(bus) {
        this.processes.delete(bus);
        for (const [windowId, entry] of [...this.entries]) {
            if (entry.bus === bus)
                this.unregister(windowId, bus);
        }
    }

    _clearEntries() {
        for (const [windowId, entry] of [...this.entries])
            this.unregister(windowId, entry.bus);
    }

    windowId(window) {
        if (!window || typeof window.get_client_type !== 'function' ||
            window.get_client_type() !== Meta.WindowClientType.X11)
            return null;
        const direct = window.get_xwindow?.();
        if (Number.isInteger(direct) && direct > 0 && direct <= 0xffffffff)
            return direct;
        const description = window.get_description?.() ?? '';
        const match = /^0x([0-9a-f]+)(?:\s|$)/i.exec(description);
        const id = match ? Number.parseInt(match[1], 16) : 0;
        return id > 0 && id <= 0xffffffff ? id : null;
    }

    getForWindow(window) {
        if (!window || this.entries.size === 0)
            return null;
        if (window.get_client_type() === Meta.WindowClientType.X11)
            return this.entries.get(this.windowId(window)) ?? null;
        const own = windowProcess(window);
        const isOurs = bus => {
            const process = this.processes.get(bus);
            return Boolean(process) && sameApplication(own, process);
        };
        const menus = [...this.entries.values()].filter(entry => isOurs(entry.bus));
        if (menus.length < 2)
            return menus[0] ?? null;
        const windows = global.display.list_all_windows()
            .filter(other => other.get_pid() === window.get_pid() && !other.get_transient_for())
            .sort((a, b) => a.get_stable_sequence() - b.get_stable_sequence());
        return pickMenu(menus, windows.indexOf(window), windows.length);
    }

    _implementation() {
        const respond = (invocation, callback) => {
            try { callback(); } catch (error) {
                invocation.return_dbus_error(`${REGISTRAR_NAME}.Error.InvalidRegistration`, String(error));
            }
        };
        return {
            RegisterWindowAsync: ([windowId, path], invocation) => respond(invocation, () => {
                this.register(windowId, invocation.get_sender(), path);
                invocation.return_value(new GLib.Variant('()', []));
            }),
            UnregisterWindowAsync: ([windowId], invocation) => respond(invocation, () => {
                this.unregister(windowId, invocation.get_sender());
                invocation.return_value(new GLib.Variant('()', []));
            }),
            GetMenuForWindowAsync: ([windowId], invocation) => {
                const entry = this.entries.get(windowId);
                if (entry)
                    invocation.return_value(new GLib.Variant('(so)', [entry.bus, entry.path]));
                else
                    invocation.return_dbus_error(`${REGISTRAR_NAME}.Error.NotFound`, 'No menu for this window');
            },
            GetMenusAsync: (_parameters, invocation) => invocation.return_value(new GLib.Variant('(a(uso))',
                [[...this.entries.values()].map(entry => [entry.windowId, entry.bus, entry.path] as [number, string, string])])),
        };
    }

    _followExternal() {
        if (this.disposed || this.ownsName || this.external || this.externalPending)
            return;
        const scope = this.externalCleanup;
        this.externalPending = true;
        dbusProxy(Gio, {
            name: REGISTRAR_NAME, path: REGISTRAR_PATH, xml: REGISTRAR_XML, flags: Gio.DBusProxyFlags.DO_NOT_LOAD_PROPERTIES,
        }, scope).then(proxy => {
            this.externalPending = false;
            this.external = proxy;
            const changedDuringSnapshot = new Set<number>();
            let snapshotPending = true;
            scope.connect(proxy, 'g-signal', (_proxy, _sender, name, parameters) => {
                if (this.disposed || this.ownsName || this.external !== proxy)
                    return;
                const values = parameters.deep_unpack();
                try {
                    if (snapshotPending && (name === 'WindowRegistered' || name === 'WindowUnregistered'))
                        changedDuringSnapshot.add(values[0]);
                    if (name === 'WindowRegistered')
                        this.register(values[0], values[1], values[2], true);
                    else if (name === 'WindowUnregistered') {
                        const entry = this.entries.get(values[0]);
                        if (entry)
                            this.unregister(values[0], entry.bus);
                    }
                } catch (error) {
                    console.error('G-OS AppMenu registrar signal:', error);
                }
            });
            proxy.call('GetMenus', null, Gio.DBusCallFlags.NONE, 3000, this.token, (source, reply) => {
                if (scope.disposed)
                    return;
                try {
                    const [entries] = source.call_finish(reply).deep_unpack();
                    if (!this.disposed && !this.ownsName && this.external === proxy) {
                        for (const [windowId, bus, path] of entries.slice(0, 512)) {
                            if (changedDuringSnapshot.has(windowId))
                                continue;
                            try {
                                this.register(windowId, bus, path, true);
                            } catch (error) {
                                console.error('G-OS AppMenu registrar entry:', error);
                            }
                        }
                    }
                } catch (error) {
                    if (!this.disposed && this.external === proxy)
                        console.error('G-OS AppMenu registrar menus:', error);
                } finally {
                    snapshotPending = false;
                }
            });
        }).catch(error => {
            if (!scope.disposed) {
                this.externalPending = false;
                console.error('G-OS AppMenu registrar proxy:', error);
            }
        });
    }

    _stopExternal() {
        this.externalPending = false;
        this.externalCleanup.dispose();
        this.externalCleanup = new ResourceScope();
        this.external = null;
    }

    destroy() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.token.cancel();
        this._stopExternal();
        this._clearEntries();
        this.exported?.unexport();
        this.exported = null;
        this.cleanup.dispose();
        if (this.owner)
            Gio.bus_unown_name(this.owner);
        this.subscription = 0;
        this.owner = 0;
        this.ownsName = false;
        this.signals.clear();
    }
}