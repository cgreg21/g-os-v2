import Clutter from 'gi://Clutter';
import St from 'gi://St';

export interface ButtonStack {
    /** The new child of the button: decorations are added to it, above the content. */
    readonly stack: St.Widget;
    /** The former child of the button. */
    readonly content: St.Widget;
}

/**
 * Puts the content of a button in a stack, so that badges and dots can be drawn over it. A St.Button holds one child:
 * adding them to the button itself makes `get_child()` return the last one instead of the content.
 */
export function stackButtonContent(button: St.Button): ButtonStack {
    const content = button.get_child() as St.Widget;
    const stack = new St.Widget({layout_manager: new Clutter.BinLayout()});
    button.set_child(stack);
    stack.add_child(content);
    return {stack, content};
}
