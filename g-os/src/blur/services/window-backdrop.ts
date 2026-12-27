import type Clutter from 'gi://Clutter';
import type Meta from 'gi://Meta';
import type St from 'gi://St';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {WindowGlass} from '../../core/services/window-glass.ts';
import {createBackdrop} from '../components/backdrop.ts';
import {OpaqueCopies} from './opaque-copies.ts';

export interface WindowBlurLook {
    readonly radius: number;
    /** The opacity of the content of the window, from 0 to 255. */
    readonly opacity: number;
    /** The radius of the corners of a window that is not maximised. */
    readonly corners: number;
    /** Lays a liquid glass over the content, in place of its surfaces; null for a content that is translucent as a whole. */
    readonly glass: {readonly opacity: number; readonly light: boolean} | null;
    /** The place of the window in the stack. */
    readonly level: number;
}

/** GNOME paints nothing behind an opaque content: the least that makes it look there. */
const NEARLY_OPAQUE = 254;

/**
 * The blur behind one window: an actor under its content, which becomes translucent. With a liquid glass, the content stays
 * opaque and a second actor lays the glass over it.
 */
export class WindowBackdrop {
    private readonly scope = new ResourceScope();
    private readonly backdrop = createBackdrop({name: 'g-os-window-blur'});
    private readonly blur = new RoundedBackdrop();
    private readonly copies = new OpaqueCopies();
    private glass: {readonly actor: St.Widget; readonly effect: WindowGlass} | null = null;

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

    update({radius, opacity, corners, glass, level}: WindowBlurLook): void {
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
        this.lay(glass);
        this.content.opacity = glass ? NEARLY_OPAQUE : opacity;
    }

    /** Puts the glass over the content, or takes it away. */
    private lay(look: WindowBlurLook['glass']): void {
        const {backdrop, blur, content} = this;
        blur.held = look !== null;
        if (!look) {
            this.glass?.actor.destroy();
            this.glass = null;
            return;
        }
        if (!this.glass) {
            const actor = createBackdrop({name: 'g-os-window-glass'});
            const effect = new WindowGlass();
            effect.source = blur;
            actor.add_effect(effect);
            this.actor.insert_child_above(actor, content);
            this.glass = {actor, effect};
        }
        const {actor, effect} = this.glass;
        actor.set_position(backdrop.x, backdrop.y);
        actor.set_size(backdrop.width, backdrop.height);
        if (effect.opacity !== look.opacity || effect.light !== look.light) {
            Object.assign(effect, look);
            effect.queue_repaint();
        }
    }

    destroy(): void {
        this.scope.dispose();
        delete (this.actor as Partial<Meta.WindowActor>).get_first_child;
        this.actor.remove_effect(this.copies);
        this.content.opacity = 255;
        this.glass?.actor.destroy();
        this.backdrop.destroy();
    }
}
