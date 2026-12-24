import { registerUniqueClass } from 'gnome-extension-framework/runtime';
import Clutter from 'gi://Clutter';
import type Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import {stageViewOf} from '../../core/services/stage-view.ts';

/**
 * Put on a window whose content is translucent over a blur: its copies (overview, Alt+Tab, previews, change of
 * workspace) and its recordings, which have no blur, show the content opaque.
 */
export const OpaqueCopies = registerUniqueClass(GObject, 'OpaqueCopies',
class OpaqueCopies extends Clutter.Effect {
    content: Clutter.Actor | null = null;
    /** Told the screen that the window is painted on, before its other effects; null for a copy or a recording. */
    painted: ((screen: Cogl.Framebuffer | null) => void) | null = null;

    vfunc_paint(node: Clutter.PaintNode, context: Clutter.PaintContext, flags: Clutter.EffectPaintFlags): void {
        const {content} = this;
        const actor = this.get_actor();
        const framebuffer = context.get_framebuffer();
        const onScreen = !actor.is_in_clone_paint() && stageViewOf(actor, framebuffer) !== null;
        this.painted?.(onScreen ? framebuffer : null);
        if (!content || onScreen) {
            super.vfunc_paint(node, context, flags);
            return;
        }
        // A node would only be drawn after this method: the window is drawn at once, while the opacity holds.
        content.set_opacity_override(255);
        actor.continue_paint(context);
        content.set_opacity_override(-1);
    }
});
