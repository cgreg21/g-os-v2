import type Clutter from 'gi://Clutter';
import St from 'gi://St';

/**
 * Gives the actors of a new view their `:first-child` and `:last-child` at once. The Shell does it once the view has been
 * drawn, one parent after the other, and each time styles again all that is under it: hundreds of styles for a small
 * grid. It finds them done instead. Call it before the view is shown, and once all its children are there.
 */
export function settleChildStyles(actor: Clutter.Actor): void {
    const shown = actor.get_children().filter(child => child.visible);
    if (actor instanceof St.Widget && shown.length > 0) {
        for (const child of shown) {
            markChild(child, 'first-child', child === shown[0]);
            markChild(child, 'last-child', child === shown.at(-1));
        }
    }
    shown.forEach(settleChildStyles);
}

/**
 * Fills an actor that is already shown. A widget that is seen has its style computed at each change, with all that is under
 * it; one that is not has it once, when it comes back. Nothing is drawn meanwhile.
 */
export function whileHidden(actor: Clutter.Actor, fill: () => void): void {
    const shown = actor.visible;
    actor.hide();
    try {
        fill();
    } finally {
        actor.visible = shown;
    }
}

/** The same for the only item of a menu that is already shown: call it before the item is added to the menu. */
export function settleOnlyItem(item: Clutter.Actor): void {
    settleChildStyles(item);
    markChild(item, 'first-child', true);
    markChild(item, 'last-child', true);
}

function markChild(child: Clutter.Actor, state: string, wanted: boolean): void {
    if (!(child instanceof St.Widget) || child.has_style_pseudo_class(state) === wanted)
        return;
    if (wanted)
        child.add_style_pseudo_class(state);
    else
        child.remove_style_pseudo_class(state);
}
