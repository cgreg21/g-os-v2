import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {disconnect} from 'gnome-extension-framework/runtime';
import {createMenuAnchor} from 'gnome-extension-framework/ui';

/**
 * Keeps a dock popup's arrow centred on its button while the dock is magnified: the arrow follows an anchor placed
 * from the button's untransformed position, instead of the magnified actor the popup would otherwise measure.
 * Does nothing when the dock is not at the bottom or has no magnification.
 */
export function anchorDockMenu(menu: PopupMenu.PopupMenu & {_dockPositionAnchor?: St.Widget; _arrowAlignment: number},
    screen: any, button: St.Widget, cleanup: ResourceScope, alignment = 0.5): void {
    if (screen.position !== 0 || !screen.magnificationBackground)
        return;
    menu._arrowAlignment = alignment;
    const anchor = createMenuAnchor();
    Main.uiGroup.add_child(anchor);
    menu._dockPositionAnchor = anchor;
    cleanup.add(() => anchor.destroy());
    // The first open happens while the dock is still being revealed: its position is not settled yet, and the
    // button may not be mapped. Placing the anchor then would leave the popup at the top left corner, so the
    // anchor is placed whenever a position can be read, and retried on idle until then.
    let retrySource = 0;
    const cancelRetry = () => {
        if (retrySource)
            GLib.source_remove(retrySource);
        retrySource = 0;
    };
    cleanup.add(cancelRetry);
    // Places the anchor at the button's resting centre. Returns false while no position can be trusted yet.
    const placeAnchor = (): boolean => {
        // An unmapped actor reports placeholder positions that are still finite: wait for the map before trusting them.
        if (!button.mapped || !screen.magnificationBackground.mapped)
            return false;
        // The allocation is the untransformed box in the parent's space: the icon's own magnification scale and
        // translation are left out, so the arrow stays on the button's resting centre.
        const parent = button.get_parent();
        if (!parent)
            return false;
        const [parentX] = parent.get_transformed_position();
        const box = button.get_allocation_box();
        const x = parentX + box.x1;
        const width = box.x2 - box.x1;
        // The popup sits above the icon itself, not above the dock: a magnified icon rises over the dock's top edge.
        const [, iconTop] = button.get_transformed_position();
        const gap = 8 * St.ThemeContext.get_for_stage(global.stage).scale_factor;
        const [valid, localX, localY] = Main.uiGroup.transform_stage_point(x, iconTop - gap);
        if (!valid || ![localX, localY, width].every(Number.isFinite))
            return false;
        anchor.set_position(localX, localY);
        anchor.set_size(Math.max(1, width), 1);
        menu._boxPointer.setPosition(anchor, menu._arrowAlignment);
        return true;
    };
    const updateAnchor = (): boolean => {
        if (!menu.isOpen)
            return true;
        return placeAnchor();
    };
    const scheduleUpdate = () => {
        if (updateAnchor() || retrySource)
            return;
        retrySource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            retrySource = 0;
            if (!updateAnchor())
                scheduleUpdate();
            return GLib.SOURCE_REMOVE;
        });
    };
    for (const actor of [button, screen.magnificationBackground]) {
        for (const property of ['allocation', 'translation-x', 'translation-y', 'scale-x', 'scale-y', 'mapped'])
            cleanup.add(disconnect(actor, actor.connect(`notify::${property}`, () => scheduleUpdate())));
    }
    const open = menu.open.bind(menu);
    menu.open = (...args) => {
        // The anchor is placed before the popup opens, so the first frame already uses the button's position.
        // Placing it only after the open left the popup at the top left corner until the next update.
        placeAnchor();
        const result = open(...args);
        scheduleUpdate();
        return result;
    };
}
