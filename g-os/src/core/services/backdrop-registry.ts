import type Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Mtk from 'gi://Mtk';
import System from 'system';
import {backdropQuality, type BackdropQuality} from '../models/backdrop-quality.js';
import {PLAIN_GLASS, type GlassLook} from '../models/glass-look.js';
import {intersects, linkedAreas, type Area} from '../models/backdrop-areas.js';

/** What the registry needs from a blur effect. */
export interface Backdrop {
    /** The radius of the blur, in the units of its actor, as it is shown. */
    readonly shownRadius: number;
    enabled: boolean;
    /**
     * The place of its window in the stack; null out of the windows. A blur is kept while nothing changes behind it,
     * whatever is painted above. Below 0 for those of the wallpaper, under every window.
     */
    level: number | null;
    /** Grows each time what is behind it may have changed. */
    version: number;
    get_actor(): Clutter.Actor | null;
}

const backdrops = new Set<Backdrop>();
/** How long the blurs of windows are kept without looking at what is behind them, in milliseconds. */
const KEEP = 500;
let refresh = 0;
let shortRefresh = 0;
/**
 * The blurs out of the windows that wait for their refresh, with the version they showed: a newer one needs nothing
 * more. Theirs comes sooner: the wallpaper or another surface often changes behind them.
 */
const stale = new Map<Backdrop, number>();
/** How many bytes of textures the blurs create before those they no longer use are given back. */
const TEXTURE_BUDGET = 256 * 1024 * 1024;
let created = 0;
let collection = 0;

/** How far around an element its blur reads pixels, in the element's units. */
export function backdropPadding(radius: number): number {
    return Math.ceil(radius * 2);
}

export function registerBackdrop(backdrop: Backdrop): void {
    backdrops.add(backdrop);
}

export function unregisterBackdrop(backdrop: Backdrop): void {
    backdrops.delete(backdrop);
    stale.delete(backdrop);
    if (backdrops.size > 0)
        return;
    if (refresh)
        GLib.source_remove(refresh);
    if (shortRefresh)
        GLib.source_remove(shortRefresh);
    if (collection)
        GLib.source_remove(collection);
    refresh = shortRefresh = collection = 0;
}

/**
 * Counts new textures of `width` x `height` pixels. The garbage collector ignores the size of textures: while a
 * window is resized, it would let gigabytes of old ones pile up.
 */
export function countTextures(width: number, height: number, count: number): void {
    created += width * height * 4 * count;
    if (created < TEXTURE_BUDGET || collection)
        return;
    collection = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 0, () => {
        created = collection = 0;
        System.gc();
        return GLib.SOURCE_REMOVE;
    });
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
    const padding = backdropPadding(backdrop.shownRadius) + 4;
    return {x: x - padding, y: y - padding, width: width + padding * 2, height: height + padding * 2};
}

/**
 * Redraws whole blurred areas: the changed ones, and every blur that reads the same pixels. Without the latter
 * two blurs near each other would each redraw a part of the other, and never stop. A window is only reached by
 * the ones under it, because it keeps its blur.
 */
function redraw(changed: (backdrop: Backdrop, area: Area) => boolean): void {
    if (paused)
        return;
    const areas = new Map<Backdrop, Area>();
    for (const backdrop of backdrops) {
        const area = sampledArea(backdrop);
        if (area)
            areas.set(backdrop, area);
    }
    for (const [backdrop, area] of linkedAreas(areas, changed, reaches)) {
        const actor = backdrop.get_actor()!;
        backdrop.version++;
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

const reaches = (from: Backdrop, to: Backdrop): boolean => to.level === null || from.level !== null && from.level < to.level;

const isWindow = (backdrop: Backdrop): boolean => backdrop.level !== null && backdrop.level >= 0;

/**
 * A backdrop showed again a blur it had kept: it is redrawn a little later, in case something else than a window
 * changed behind it, such as the wallpaper or a widget. Those of the windows go together: one by one, they would
 * never stop.
 */
export function refreshKeptLater(backdrop: Backdrop): void {
    if (!isWindow(backdrop)) {
        stale.set(backdrop, backdrop.version);
        shortRefresh ||= GLib.timeout_add(GLib.PRIORITY_DEFAULT, wallpaperMoves ? KEEP * 2 : quality.keep, () => {
            shortRefresh = 0;
            redraw(candidate => stale.get(candidate) === candidate.version);
            stale.clear();
            return GLib.SOURCE_REMOVE;
        });
        return;
    }
    refresh ||= GLib.timeout_add(GLib.PRIORITY_DEFAULT, KEEP, () => {
        refresh = 0;
        redraw(isWindow);
        return GLib.SOURCE_REMOVE;
    });
}

/** Redraws one backdrop with everything its blur reads. */
export function redrawBackdrop(backdrop: Backdrop): void {
    redraw(candidate => candidate === backdrop);
}

/** Redraws the backdrops that read pixels of `area` (stage coordinates), among those that are above what changed. */
export function redrawBackdropsOver(area: Area, above: (actor: Clutter.Actor) => boolean): void {
    redrawBackdropsOverAll([area], above);
}

/** The same for what changed in several places at once. */
export function redrawBackdropsOverAll(areas: readonly Area[], above: (actor: Clutter.Actor) => boolean): void {
    redraw((backdrop, sampled) => areas.some(area => intersects(sampled, area)) && above(backdrop.get_actor()!));
}

/**
 * While the wallpaper moves, whoever moves it redraws the blurs over it. The screen is then painted all the time: a blur that
 * shows again what it had kept is no sign of a change behind it any more.
 */
let wallpaperMoves = false;
export function setWallpaperMoves(moves: boolean): void {
    wallpaperMoves = moves;
}

/** The quality of every blur (`blur-quality`). */
let quality = backdropQuality(1);
export const currentQuality = (): BackdropQuality => quality;

export function setBackdropQuality(choice: number): void {
    quality = backdropQuality(choice);
    redraw(() => true);
}

/** What every blur looks like (`glass-*`). */
let glass = PLAIN_GLASS;
export const currentGlass = (): GlassLook => glass;

export function setGlassLook(look: GlassLook): void {
    if (JSON.stringify(look) === JSON.stringify(glass))
        return;
    glass = look;
    redraw(() => true);
}

/** Whether every blur is put aside, to save energy. */
let paused = false;
export const backdropsPaused = (): boolean => paused;
const pauseListeners = new Set<(paused: boolean) => void>();

/** Calls `listener` each time the blurs are put aside or brought back, until the returned function is called. */
export function onBackdropsPaused(listener: (paused: boolean) => void): () => void {
    pauseListeners.add(listener);
    return () => pauseListeners.delete(listener);
}

export function pauseBackdrops(pause: boolean): void {
    if (paused === pause)
        return;
    paused = pause;
    if (!paused)
        redraw(() => true);
    for (const backdrop of backdrops)
        backdrop.get_actor()?.queue_redraw();
    for (const listener of [...pauseListeners])
        listener(pause);
}

export function hasBackdrops(): boolean {
    return backdrops.size > 0 && !paused;
}
