import type Clutter from 'gi://Clutter';
import Mtk from 'gi://Mtk';
import {intersects, linkedAreas, type Area} from '../models/backdrop-areas.js';

/** What the registry needs from a blur effect. */
export interface Backdrop {
    blurRadius: number;
    enabled: boolean;
    get_actor(): Clutter.Actor | null;
}

const backdrops = new Set<Backdrop>();

/** How far around an element its blur reads pixels, in the element's units. */
export function backdropPadding(radius: number): number {
    return Math.ceil(radius * 2);
}

export function registerBackdrop(backdrop: Backdrop): void {
    backdrops.add(backdrop);
}

export function unregisterBackdrop(backdrop: Backdrop): void {
    backdrops.delete(backdrop);
}

/** The area a backdrop reads on the stage, a little larger so that a rounded redraw clip still covers it. */
function sampledArea(backdrop: Backdrop): Area | null {
    const actor = backdrop.enabled ? backdrop.get_actor() : null;
    if (!actor?.mapped || !actor.has_allocation())
        return null;
    const [x, y] = actor.get_transformed_position();
    const [width, height] = actor.get_transformed_size();
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0)
        return null;
    const padding = backdropPadding(backdrop.blurRadius) + 2;
    return {x: x - padding, y: y - padding, width: width + padding * 2, height: height + padding * 2};
}

/**
 * Redraws whole blurred areas: the changed ones, and every blur that reads the same pixels. Without the latter
 * two blurs near each other would each redraw a part of the other, and never stop.
 */
function redraw(changed: (backdrop: Backdrop, area: Area) => boolean): void {
    const areas = new Map<Backdrop, Area>();
    for (const backdrop of backdrops) {
        const area = sampledArea(backdrop);
        if (area)
            areas.set(backdrop, area);
    }
    for (const [backdrop, area] of linkedAreas(areas, changed)) {
        const actor = backdrop.get_actor()!;
        const [x, y] = actor.get_transformed_position();
        const [width, height] = actor.get_transformed_size();
        const [scaleX, scaleY] = [actor.width / width, actor.height / height];
        const left = Math.floor((area.x - x) * scaleX);
        const top = Math.floor((area.y - y) * scaleY);
        actor.queue_redraw_with_clip(new Mtk.Rectangle({
            x: left, y: top,
            width: Math.ceil((area.x + area.width - x) * scaleX) - left,
            height: Math.ceil((area.y + area.height - y) * scaleY) - top,
        }));
    }
}

/** Redraws one backdrop with everything its blur reads. */
export function redrawBackdrop(backdrop: Backdrop): void {
    redraw(candidate => candidate === backdrop);
}

/** Redraws the backdrops above windows that read pixels of `area` (stage coordinates). */
export function redrawBackdropsOver(area: Area, windows: Clutter.Actor): void {
    redraw((backdrop, sampled) => intersects(sampled, area) && !windows.contains(backdrop.get_actor()!));
}

export function hasBackdrops(): boolean {
    return backdrops.size > 0;
}
