import Clutter from 'gi://Clutter';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';
import {getActorParent, removeActorFromParent} from 'gnome-extension-framework/ui';
import {alignMenuRows} from '../models/menu-rows.ts';

export class NativeMenuContent {
    [key: string]: any;
    constructor(menu, holder, { onOpen = () => {}, onClose = () => {}}: any = {}) {
        this.menu = menu;
        this.holder = holder;
        this.onOpen = onOpen;
        this.onClose = onClose;
        this.destroyed = false;
    }

    alignDeviceRows(actor = this.saved?.actor) {
        alignMenuRows(actor, Clutter);
    }

    mount(nativeMenu, notifyOpen = true) {
        if (this.destroyed)
            return false;
        this.restore();
        const actor = nativeMenu?.box;
        const parent = actor?.get_parent();
        if (!parent)
            return false;
        let index;
        try {
            index = parent.get_children().indexOf(actor);
        } catch {
            return false;
        }
        if (index < 0 || !removeActorFromParent(actor, parent))
            return false;
        this.saved = {actor, parent, index, nativeMenu, notifyOpen, wasOpen: Boolean(nativeMenu.isOpen)};
        actor.add_style_class_name('g-os-status-native-content');
        try {
            this.holder.add_child(actor);
        } catch {
            this.saved = null;
            try {
                parent.insert_child_at_index(actor, index);
            } catch {
                // The original menu parent may have been disposed.
            }
            actor.remove_style_class_name('g-os-status-native-content');
            return false;
        }
        actor.show();
        this.alignDeviceRows(actor);
        this.mountCleanup = new ResourceScope();
        this.mountCleanup.add(disconnect(nativeMenu,
            nativeMenu.connect('activate', () => this.menu.close())));
        nativeMenu.isOpen = true;
        if (notifyOpen)
            this.onOpen();
        return true;
    }

    destroy() {
        if (this.destroyed)
            return;
        this.restore();
        this.destroyed = true;
    }

    restore() {
        if (!this.saved)
            return;
        const {actor, parent, index, nativeMenu, notifyOpen, wasOpen} = this.saved;
        this.saved = null;
        this.mountCleanup?.dispose();
        this.mountCleanup = null;
        const currentParent = getActorParent(actor);
        if (currentParent && currentParent !== parent)
            removeActorFromParent(actor, currentParent);
        actor.remove_style_class_name('g-os-status-native-content');
        if (!getActorParent(actor)) {
            try {
                parent.insert_child_at_index(actor, index);
            } catch {
                // GNOME may have disposed the original native menu parent.
            }
        }
        try {
            nativeMenu.isOpen = wasOpen;
        } catch {
            // Ignore a native menu disposed during Shell teardown.
        }
        if (notifyOpen)
            this.onClose();
    }
}
