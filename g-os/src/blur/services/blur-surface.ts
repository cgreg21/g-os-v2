import St from 'gi://St';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {isTransparentBackground} from '../../common/services/transparent-background.ts';
import {isTranslucentAlpha, planBlurSurface, type BlurCorners} from '../models/blur-surface.ts';

/**
 * `visible`: any fill that is not fully transparent keeps the blur (the panel, where an opaque fill simply hides it).
 * `translucent`: only a fill that lets the blur show through keeps it; gradients and images are never blurred.
 */
export type FillRule = 'visible' | 'translucent';

export interface BlurSurfaceOptions {
    /** Name of the effect on the actor: one name per blurred surface of that actor. */
    name: string;
    /** Theme node whose fill decides whether there is a backdrop to blur. */
    node: St.ThemeNode;
    enabled: boolean;
    blurRadius: number;
    corners: BlurCorners;
    /** Defaults to `visible`. */
    fill?: FillRule;
}

/** Corner radii of a theme node, in logical pixels: top-left, top-right, bottom-left, bottom-right. */
export function cornersOf(node: St.ThemeNode): BlurCorners {
    return [
        node.get_border_radius(St.Corner.TOPLEFT), node.get_border_radius(St.Corner.TOPRIGHT),
        node.get_border_radius(St.Corner.BOTTOMLEFT), node.get_border_radius(St.Corner.BOTTOMRIGHT),
    ];
}

function translucentFill(node: St.ThemeNode): boolean {
    const [gradient] = node.get_background_gradient();
    if (gradient !== St.GradientType.NONE || node.get_background_image())
        return false;
    return isTranslucentAlpha(node.get_background_color().alpha);
}

/**
 * Puts the blur effect `name` on `actor`, created once, and applies the plan of the request. The effect is
 * kept (and switched off) rather than removed, so that toggling a surface does not rebuild its pipeline.
 */
export function syncBlurSurface(actor: St.Widget, options: BlurSurfaceOptions): RoundedBackdrop {
    let effect = actor.get_effect(options.name) as RoundedBackdrop | null;
    if (!effect) {
        effect = new RoundedBackdrop();
        actor.add_effect_with_name(options.name, effect);
    }
    const fillVisible = options.fill === 'translucent'
        ? translucentFill(options.node)
        : !isTransparentBackground(options.node, St.GradientType.NONE);
    const plan = planBlurSurface({
        enabled: options.enabled,
        fillVisible,
        blurRadius: options.blurRadius,
        corners: options.corners,
    });
    effect.enabled = plan.enabled;
    effect.blurRadius = plan.blurRadius;
    effect.cornerRadii = plan.corners;
    effect.queue_repaint();
    return effect;
}

/** Removes the blur effect `name` from `actor`, if it has one. */
export function removeBlurSurface(actor: St.Widget, name: string): void {
    const effect = actor.get_effect(name);
    if (effect)
        actor.remove_effect(effect);
}
