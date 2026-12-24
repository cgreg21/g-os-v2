import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import {registerUniqueClass} from '../../common/models/register-unique-class.ts';
import {stageViewOf} from '../../core/services/stage-view.ts';

/**
 * Put on a window whose content is translucent over a blur: its copies (overview, Alt+Tab, previews, change of
 * workspace) and its recordings, which have no blur, show the content opaque.
 */
export const OpaqueCopies = registerUniqueClass(GObject, 'OpaqueCopies',
class OpaqueCopies extends Clutter.Effect {
    content: Clutter.Actor | null = null;

    vfunc_paint(node: Clutter.PaintNode, context: Clutter.PaintContext, flags: Clutter.EffectPaintFlags): void {
        const {content} = this;
        const actor = this.get_actor();
        if (!content || !actor.is_in_clone_paint() && stageViewOf(actor, context.get_framebuffer())) {
            super.vfunc_paint(node, context, flags);
            return;
        }
        // A node would only be drawn after this method: the window is drawn at once, while the opacity holds.
        content.set_opacity_override(255);
        actor.continue_paint(context);
        content.set_opacity_override(-1);
    }
});
