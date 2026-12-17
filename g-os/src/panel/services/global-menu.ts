import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {removeActorFromParent} from 'gnome-extension-framework/ui';
import {DbusMenuClient} from './dbus-menu-client.ts';
import {alignMenuRows} from '../models/menu-rows.ts';
import {applyPanelButtonMetrics} from '../models/panel-button-metrics.ts';
import {createPanelButton} from '../components/panel-button.ts';
import {applyNativeMenuTheme} from '../models/menu-theme.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';
import {addMenuAccel} from '../components/menu-accel.ts';
import {createScrollBox} from 'gnome-extension-framework/ui';

export function removeGlobalMenuActor(actor, expectedParent) {
    return expectedParent ? removeActorFromParent(actor, expectedParent) : false;
}

export function isGlobalMenuActionEnabled(group, action, target) {
    if (!group?.has_action(action) || !group.get_action_enabled(action))
        return false;
    const parameter = group.get_action_parameter_type(action);
    return parameter ? Boolean(target?.is_of_type(parameter)) : !target;
}

export class GtkGlobalMenu {
    [key: string]: any;

    constructor(container, { menuManager, uiGroup, registrar = null as any,
        timestamp = () => 0, stylePrefix = 'g-os', getButtonMetrics = () => null}) {
        Object.assign(this, {container, menuManager, uiGroup, registrar,
            timestamp, stylePrefix, getButtonMetrics});
        this.window = null;
        this.windowCleanup = new ResourceScope();
        this.registrarCleanup = new ResourceScope();
        this.remoteSignals = [];
        this.buttons = [];
        this.models = [];
        this.groups = {};
        this.generation = 0;
        this.idle = 0;
        this.watcher = 0;
        this.disposed = false;
        this.refreshing = false;
        this.requestedMenu = null;
        this.requestedSubmenus = new Set();
        this.submenus = [];
        this.dbusClient = null;
        this.backend = null;
        if (registrar) {
            this.registrarCleanup.add(disconnect(registrar, registrar.connect('changed', (_registrar, windowId) => {
                if (registrar.windowId(this.window) === windowId)
                    this._load();
            })));
        }
        container.hide();
    }

    setWindow(window) {
        if (window && typeof window.connect !== 'function')
            window = null;
        if (this.disposed || this.window === window)
            return;
        this._disconnectWindow();
        this.window = window;
        if (window) {
            for (const signal of ['notify::gtk-unique-bus-name', 'notify::gtk-menubar-object-path',
                'notify::gtk-app-menu-object-path', 'notify::gtk-application-object-path', 'notify::gtk-window-object-path'])
                this.windowCleanup.add(disconnect(window, window.connect(signal, () => this._load())));
            this.windowCleanup.add(disconnect(window, window.connect('unmanaged', () => this.setWindow(null))));
        }
        this._load();
    }

    _disconnectWindow() {
        this.windowCleanup.dispose();
        this.windowCleanup = new ResourceScope();
    }

    _clearButtons() {
        // Clear ownership before invoking GNOME teardown: closing or destroying
        // a popup may synchronously re-enter this cleanup path.
        const buttons = this.buttons.splice(0);
        this.submenus = [];
        for (const {button, menu} of buttons) {
            try {
                menu.close({animate: false});
            } catch {
                // A menu may already be closing as its owning window disappears.
            }
            try {
                this.menuManager.removeMenu(menu);
            } catch {
                // Menu-manager teardown can race with extension shutdown.
            }
            try {
                menu.destroy();
            } catch {
                // Continue releasing the remaining global-menu actors.
            }
            removeGlobalMenuActor(button, this.container);
            try {
                button.destroy();
            } catch {
                // The button may already have been disposed by its parent.
            }
        }
        this.container.hide();
    }

    _clearRemote() {
        this.generation++;
        this.requestedMenu = null;
        this.requestedSubmenus.clear();
        if (this.idle)
            GLib.source_remove(this.idle);
        this.idle = 0;
        if (this.watcher)
            Gio.bus_unwatch_name(this.watcher);
        this.watcher = 0;
        for (const [object, signal] of this.remoteSignals)
            object.disconnect(signal);
        this.remoteSignals = [];
        this.dbusClient?.destroy();
        this.dbusClient = null;
        this.backend = null;
        this.models = [];
        this.groups = {};
        this._clearButtons();
    }

    _load() {
        this._clearRemote();
        const window = this.window;
        const bus = window?.get_gtk_unique_bus_name?.();
        const applicationMenu = window?.get_gtk_app_menu_object_path?.();
        const menubar = window?.get_gtk_menubar_object_path?.();
        if (this.disposed)
            return;
        if (!bus || (!applicationMenu && !menubar)) {
            const entry = this.registrar?.getForWindow(window);
            if (entry) {
                this.dbusClient = new DbusMenuClient(entry.bus, entry.path,
                    {timestamp: this.timestamp});
                this.backend = 'dbusmenu';
                this.groups.dbus = this.dbusClient.actions;
                this.models = [{kind: 'menubar', model: this.dbusClient.model}];
                this.watcher = Gio.bus_watch_name_on_connection(Gio.DBus.session, entry.bus,
                    Gio.BusNameWatcherFlags.NONE, null, () => this._clearRemote());
                this._refresh();
            }
            return;
        }
        this.backend = 'gtk';
        const paths = {app: window.get_gtk_application_object_path?.(), win: window.get_gtk_window_object_path?.()};
        for (const [prefix, path] of Object.entries(paths)) {
            if (!path)
                continue;
            const group = Gio.DBusActionGroup.get(Gio.DBus.session, bus, path);
            this.groups[prefix] = group;
            for (const signal of ['action-added', 'action-removed', 'action-enabled-changed', 'action-state-changed'])
                this.remoteSignals.push([group, group.connect(signal as any, () => this._queueRefresh())]);
        }
        for (const [kind, path] of [['application', applicationMenu], ['menubar', menubar]]) {
            if (path)
                this.models.push({kind, model: Gio.DBusMenuModel.get(Gio.DBus.session, bus, path)});
        }
        this.watcher = Gio.bus_watch_name_on_connection(Gio.DBus.session, bus,
            Gio.BusNameWatcherFlags.NONE, null, () => this._clearRemote());
        this._refresh();
    }

    _queueRefresh() {
        if (this.disposed || this.idle)
            return;
        this.idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this.idle = 0;
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    _attribute(model, index, name) {
        return model.get_item_attribute_value(index, name, null);
    }

    _label(model, index) {
        const text = this._attribute(model, index, 'label')?.deep_unpack();
        return typeof text === 'string' ? text.replace(/__/g, '\u0000').replace(/_/g, '').replace(/\u0000/g, '_') : '';
    }

    _watchModel(model, visited = new Set(), depth = 0) {
        if (!model || visited.has(model) || visited.size >= 256 || depth > 8)
            return;
        visited.add(model);
        if (!this.remoteSignals.some(([object]) => object === model))
            this.remoteSignals.push([model, model.connect('items-changed', () => this._queueRefresh())]);
        for (let index = 0; index < Math.min(model.get_n_items(), 128); index++) {
            for (const link of ['section', 'submenu'])
                this._watchModel(model.get_item_link(index, link), visited, depth + 1);
        }
    }

    _fill(menu, model, depth = 0) {
        if (!model || depth > 8 || this.remainingItems <= 0)
            return;
        for (let index = 0; index < Math.min(model.get_n_items(), 128); index++) {
            if (this.remainingItems-- <= 0)
                break;
            if (this._attribute(model, index, 'x-dbusmenu-type')?.deep_unpack() === 'separator') {
                menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                continue;
            }
            const section = model.get_item_link(index, 'section');
            if (section) {
                if (index > 0)
                    menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                this._fill(menu, section, depth + 1);
                continue;
            }
            const label = this._label(model, index);
            if (!label)
                continue;
            const submenu = model.get_item_link(index, 'submenu');
            if (submenu) {
                const item = new PopupMenu.PopupSubMenuMenuItem(label);
                applyNativeMenuTheme(item.menu, `${this.stylePrefix}-popup-submenu`);
                item.setSensitive(this._attribute(model, index, 'x-dbusmenu-enabled')?.deep_unpack() !== false);
                const open = item.menu.open.bind(item.menu);
                item.menu.open = (...args) => {
                    if (typeof submenu.id === 'number')
                        this.requestedSubmenus.add(submenu.id);
                    submenu.aboutToShow?.();
                    return open(...args);
                };
                item.menu.connect('open-state-changed', (_menu, open) => {
                    if (!open && !this.refreshing)
                        this.requestedSubmenus.delete(submenu.id);
                });
                this.submenus.push({menu: item.menu, model: submenu, reopen: open});
                menu.addMenuItem(item);
                this._fill(item.menu, submenu, depth + 1);
                continue;
            }
            const item = new PopupMenu.PopupMenuItem(label);
            const detailed = this._attribute(model, index, 'action')?.deep_unpack();
            const target = this._attribute(model, index, 'target');
            const separator = typeof detailed === 'string' ? detailed.indexOf('.') : -1;
            const prefix = separator > 0 ? detailed.slice(0, separator) : '';
            const action = separator > 0 ? detailed.slice(separator + 1) : '';
            const group = this.groups[prefix];
            const enabled = isGlobalMenuActionEnabled(group, action, target);
            item.setSensitive(enabled);
            if (enabled) {
                const state = group.get_action_state(action);
                if (state?.get_type_string() === 'b' && state.deep_unpack())
                    item.setOrnament(this._attribute(model, index, 'x-dbusmenu-toggle-type')?.deep_unpack() === 'radio'
                        ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.CHECK);
                else if (target && state?.equal(target))
                    item.setOrnament(PopupMenu.Ornament.DOT);
            }
            const accelerator = this._attribute(model, index, 'accel')?.deep_unpack();
            if (typeof accelerator === 'string')
                addMenuAccel(item, accelerator);
            const generation = this.generation;
            item.connect('activate', () => {
                if (this.disposed || generation !== this.generation ||
                    !isGlobalMenuActionEnabled(group, action, target))
                    return;
                group.activate_action(action, target ?? null);
            });
            menu.addMenuItem(item);
        }
        alignMenuRows(menu.box, Clutter);
    }

    _addButton(label, model, enabled = true, key = label) {
        const button = createPanelButton({
            text: label, styleClass: `${this.stylePrefix}-global-menu-button`,
            accessibleName: label, canFocus: enabled, reactive: enabled,
        });
        button.opacity = enabled ? 255 : 100;
        const metrics = this.getButtonMetrics();
        if (metrics)
            applyPanelButtonMetrics(button, metrics);
        const menu = new PopupMenu.PopupMenu(button, 0, St.Side.TOP);
        this.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        menu._boxPointer.bin.set_child(null);
        menu._boxPointer.bin.set_child(createScrollBox(menu.box, {hPolicy: 1, vPolicy: 1, overlay: true}));
        applyNativeMenuTheme(menu, `${this.stylePrefix}-popup`);
        this.menuManager.addMenu(menu);
        this._fill(menu, model);
        const open = menu.open.bind(menu);
        menu.open = (...args) => {
            this.requestedMenu = key;
            model.aboutToShow?.();
            return open(...args);
        };
        menu.connect('open-state-changed', (_menu, open) => {
            if (!open && !this.refreshing && this.requestedMenu === key)
                this.requestedMenu = null;
        });
        button.connect('clicked', () => menu.toggle());
        button.connect('popup-menu', () => menu.open());
        this.container.add_child(button);
        this.buttons.push({button, menu, label, key, reopen: open});
    }

    _refresh() {
        if (this.disposed)
            return;
        this.generation++;
        this.remainingItems = 4096;
        const open = this.buttons.find(entry => entry.menu.isOpen)?.key ?? this.requestedMenu;
        this.refreshing = true;
        this._clearButtons();
        const visited = new Set();
        for (const {kind, model} of this.models) {
            this._watchModel(model, visited);
            if (model.get_n_items() === 0)
                continue;
            if (kind === 'application') {
                this._addButton('Application', model, true, 'application');
                continue;
            }
            const addItems = (section, path = '', ancestors = new Set(), depth = 0) => {
                if (depth > 8 || ancestors.has(section) || this.buttons.length >= 32)
                    return;
                const nextAncestors = new Set(ancestors).add(section);
                for (let index = 0; index < Math.min(section.get_n_items(), 128) && this.buttons.length < 32; index++) {
                    const itemPath = `${path}/${index}`;
                    const nested = section.get_item_link(index, 'section');
                    if (nested) {
                        addItems(nested, itemPath, nextAncestors, depth + 1);
                        continue;
                    }
                    const label = this._label(section, index);
                    const submenu = section.get_item_link(index, 'submenu');
                    if (label && submenu)
                        this._addButton(label, submenu,
                            this._attribute(section, index, 'x-dbusmenu-enabled')?.deep_unpack() !== false,
                            JSON.stringify([kind, itemPath, label]));
                }
            };
            addItems(model);
        }
        for (let index = this.remoteSignals.length - 1; index >= 0; index--) {
            const [object, signal] = this.remoteSignals[index];
            if (typeof object.get_n_items === 'function' && !visited.has(object)) {
                object.disconnect(signal);
                this.remoteSignals.splice(index, 1);
            }
        }
        if (this.buttons.length)
            this.container.show();
        this.refreshing = false;
        this.buttons.find(entry => entry.key === open)?.reopen();
        for (const {reopen, model} of this.submenus) {
            if (this.requestedSubmenus.has(model.id) && model.get_n_items() > 0)
                reopen(false);
        }
    }

    destroy() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.registrarCleanup.dispose();
        this._disconnectWindow();
        this._clearRemote();
        this.window = null;
    }
}