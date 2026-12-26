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
        markChild(shown[0], 'first-child');
        markChild(shown.at(-1)!, 'last-child');
    }
    shown.forEach(settleChildStyles);
}

function markChild(child: Clutter.Actor, state: string): void {
    if (child instanceof St.Widget)
        child.add_style_pseudo_class(state);
}
