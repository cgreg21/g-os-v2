import Clutter from 'gi://Clutter';
import {removeAction, ResourceScope} from 'gnome-extension-framework/runtime';

/**
 * Lets the pointer use an actor shown over an open menu. A menu receives every event while it is open, so the actor
 * takes them in its turn for as long as the pointer is over it, and gives them back when it leaves. The keyboard comes
 * with the pointer: Escape is for `onEscape`.
 */
export class PointerGrab {
    private readonly scope = new ResourceScope();
    private grab: Clutter.Grab | null = null;

    constructor(private readonly actor: Clutter.Actor, onEscape: () => void) {
        const keys = new Clutter.KeyController();
        keys.connect('key-press', () => {
            if (keys.get_key()[1] !== Clutter.KEY_Escape)
                return Clutter.EVENT_PROPAGATE;
            onEscape();
            return Clutter.EVENT_STOP;
        });
        actor.add_action(keys);
        this.scope.add(() => removeAction(actor, keys));
        this.scope.connect(global.backend.get_cursor_tracker(), 'position-invalidated', () => this.sync());
        this.scope.connect(actor, 'notify::allocation', () => this.sync());
    }

    private sync(): void {
        const [pointerX, pointerY] = global.get_pointer();
        const [x, y] = this.actor.get_transformed_position();
        const [width, height] = this.actor.get_transformed_size();
        const inside = pointerX >= x && pointerX < x + width && pointerY >= y && pointerY < y + height;
        if (inside === (this.grab !== null))
            return;
        if (inside)
            this.grab = global.stage.grab(this.actor);
        else
            this.dismiss();
    }

    private dismiss(): void {
        this.grab?.dismiss();
        this.grab = null;
    }

    release(): void {
        this.scope.dispose();
        this.dismiss();
    }
}
