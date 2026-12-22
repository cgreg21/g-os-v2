import St from 'gi://St';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {isTransparentBackground} from '../../common/services/transparent-background.ts';

const EFFECT = 'g-os-widget-blur';
const styleSignals = new WeakMap<St.Widget, number>();

/**
 * Blurs what is behind a desktop widget, following its rounded corners (`desktop-widget-blur`). Without a
 * background the effect stays off; an opaque background skips the blur.
 */
export function syncWidgetBlur(actor: St.Widget, enabled: boolean, radius: number): void {
    let effect = actor.get_effect(EFFECT) as RoundedBackdrop | null;
    if (!enabled) {
        if (effect) {
            const id = styleSignals.get(actor);
            if (id)
                actor.disconnect(id);
            styleSignals.delete(actor);
            actor.remove_effect(effect);
        }
        return;
    }
    if (!effect) {
        effect = new RoundedBackdrop();
        actor.add_effect_with_name(EFFECT, effect);
        styleSignals.set(actor, actor.connect('style-changed', () => syncWidgetBlur(actor, true, effect!.blurRadius)));
    }
    effect.blurRadius = radius;
    const node = actor.get_theme_node();
    effect.cornerRadii = [St.Corner.TOPLEFT, St.Corner.TOPRIGHT, St.Corner.BOTTOMLEFT, St.Corner.BOTTOMRIGHT]
        .map(corner => node.get_border_radius(corner)) as [number, number, number, number];
    const [gradient] = node.get_background_gradient();
    effect.enabled = !isTransparentBackground(node, St.GradientType.NONE);
    effect.skipOpaque = node.get_background_color().alpha === 255 && gradient === St.GradientType.NONE;
    effect.queue_repaint();
}
