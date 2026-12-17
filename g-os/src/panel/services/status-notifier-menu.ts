import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {applyNativeMenuTheme} from '../models/menu-theme.ts';
import {alignMenuRows} from '../models/menu-rows.ts';
import {DbusMenuClient} from './dbus-menu-client.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

export class StatusNotifierMenu {
    [key: string]: any;

    constructor(button: any, item: any) {
        this.button = button;
        this.path = item.properties.Menu;
        this.client = new DbusMenuClient(item.bus, this.path,
            {timestamp: () => global.get_current_time()});
        this.menu = new PopupMenu.PopupMenu(button, 0.5, St.Side.TOP);
        applyNativeMenuTheme(this.menu, 'g-os-popup');
        Main.uiGroup.add_child(this.menu.actor);
        this.menu.actor.hide();
        Main.panel.menuManager.addMenu(this.menu);
        this.cleanup = new ResourceScope();
        this.cleanup.add(disconnect(this.client.model,
            this.client.model.connect('items-changed', () => this.refresh())));
        this.cleanup.add(disconnect(this.menu, this.menu.connect('open-state-changed', (_menu: any, open: boolean) => {
            if (open) {
                this.client.model.aboutToShow();
                this.client.refresh();
                this.refresh();
            }
        })));
        this.refresh();
    }

    private attribute(model: any, index: number, name: string) {
        return model.get_item_attribute_value(index, name)?.deep_unpack();
    }

    private fill(menu: any, model: any, depth = 0) {
        if (depth > 8)
            return;
        for (let index = 0; index < Math.min(model.get_n_items(), 128); index++) {
            if (this.attribute(model, index, 'x-dbusmenu-type') === 'separator') {
                menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                continue;
            }
            const rawLabel = this.attribute(model, index, 'label');
            if (!rawLabel)
                continue;
            const label = rawLabel.replace(/__/g, '\u0000').replace(/_/g, '').replace(/\u0000/g, '_');
            const enabled = this.attribute(model, index, 'x-dbusmenu-enabled') !== false;
            const submenu = model.get_item_link(index, 'submenu');
            if (submenu) {
                const entry = new PopupMenu.PopupSubMenuMenuItem(label);
                applyNativeMenuTheme(entry.menu, 'g-os-popup-submenu');
                entry.setSensitive(enabled);
                entry.menu.connect('open-state-changed', (_menu: any, open: boolean) => {
                    if (open) {
                        submenu.aboutToShow?.();
                        this.client.refresh();
                    }
                });
                this.fill(entry.menu, submenu, depth + 1);
                menu.addMenuItem(entry);
                continue;
            }
            const entry = new PopupMenu.PopupMenuItem(label);
            const action = this.attribute(model, index, 'action');
            const actionId = typeof action === 'string' && action.startsWith('dbus.')
                ? action.slice(5) : '';
            entry.setSensitive(enabled && Boolean(actionId) && this.client.actions.get_action_enabled(actionId));
            const state = actionId ? this.client.actions.get_action_state(actionId) : null;
            if (state?.get_type_string() === 'b' && state.deep_unpack())
                entry.setOrnament(this.attribute(model, index, 'x-dbusmenu-toggle-type') === 'radio'
                    ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.CHECK);
            entry.connect('activate', () => {
                if (actionId)
                    this.client.actions.activate_action(actionId);
            });
            menu.addMenuItem(entry);
        }
        alignMenuRows(menu.box, Clutter);
    }

    refresh(): void {
        if (!this.menu || this.client.disposed)
            return;
        this.menu.removeAll();
        this.fill(this.menu, this.client.model);
    }

    toggle(): void {
        this.menu.toggle();
    }

    open(): void {
        this.menu.open();
    }

    destroy(): void {
        if (!this.menu)
            return;
        this.cleanup.dispose();
        this.menu.close({animate: false});
        Main.panel.menuManager.removeMenu(this.menu);
        this.menu.destroy();
        this.client.destroy();
        this.menu = null;
        this.client = null;
    }
}
