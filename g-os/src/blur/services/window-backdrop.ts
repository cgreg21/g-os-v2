import type Clutter from 'gi://Clutter';
import type Meta from 'gi://Meta';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {createBackdrop} from '../components/backdrop.ts';
import {OpaqueCopies} from './opaque-copies.ts';

export interface WindowBlurLook {
    readonly radius: number;
    /** The opacity of the content of the window, from 0 to 255. */
    readonly opacity: number;
    /** The radius of the corners of a window that is not maximised. */
    readonly corners: number;
    /** The place of the window in the stack. */
    readonly level: number;
}

/** The blur behind one window: an actor under its content, which becomes translucent. */
export class WindowBackdrop {
    private readonly scope = new ResourceScope();
    private readonly backdrop = createBackdrop({name: 'g-os-window-blur'});
    private readonly blur = new RoundedBackdrop();
    private readonly copies = new OpaqueCopies();

    /** `content` is the first child of the actor of the window: what the application draws. `gone` is called when the actor goes. */
    constructor(private readonly actor: Meta.WindowActor, private readonly window: Meta.Window, private readonly content: Clutter.Actor, gone: () => void) {
        this.scope.connect(actor, 'destroy', gone);
        this.blur.skipCopies = true;
        this.backdrop.add_effect(this.blur);
        actor.insert_child_below(this.backdrop, content);
        // GNOME greys the first child of a window that does not answer: this is still the content.
        actor.get_first_child = () => content;
        this.copies.content = content;
        const {backdrop, blur} = this;
        this.copies.painted = screen => { blur.screen = screen; };
        blur.place = () => ({x: actor.x + backdrop.x, y: actor.y + backdrop.y, width: backdrop.width, height: backdrop.height});
        actor.add_effect(this.copies);
    }

    update({radius, opacity, corners, level}: WindowBlurLook): void {
        const {backdrop, blur, window} = this;
        const frame = window.get_frame_rect();
        const buffer = window.get_buffer_rect();
        blur.level = level;
        backdrop.set_position(frame.x - buffer.x, frame.y - buffer.y);
        backdrop.set_size(frame.width, frame.height);
        const cornerRadius = window.maximized_horizontally || window.maximized_vertically ? 0 : corners;
        if (blur.blurRadius !== radius || blur.cornerRadius !== cornerRadius) {
            Object.assign(blur, {blurRadius: radius, cornerRadius});
            blur.queue_repaint();
        }
        this.content.opacity = opacity;
    }

    destroy(): void {
        this.scope.dispose();
        delete (this.actor as Partial<Meta.WindowActor>).get_first_child;
        this.actor.remove_effect(this.copies);
        this.content.opacity = 255;
        this.backdrop.destroy();
    }
}
