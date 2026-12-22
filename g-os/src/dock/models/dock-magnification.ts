import {rectangleContains, type Rectangle} from 'gnome-extension-framework/runtime';
import {approachIntensity, computeMagnificationWave, wavePace, type MagnificationWave} from './magnification-wave.ts';

/** Actor surface the magnification needs; satisfied by Clutter actors and by test doubles. */
export interface MagnifiedActor {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly hover?: boolean;
    translation_x: number;
    translation_y: number;
    set_scale(scaleX: number, scaleY: number): void;
}

export interface MagnifiedItem {
    actor: MagnifiedActor;
    /** Fixed items (widgets) keep their size, make room for their neighbours and never drive the wave. */
    fixed: boolean;
}

export interface DockMagnificationLayout {
    /** Stage rectangle of the dock container, headroom included. */
    bounds: Rectangle;
    /** Stage rectangle of the visible dock surface at rest. */
    surface: Rectangle;
    /** Stage position of the actor that parents the items. */
    origin: readonly number[];
    amplitude: number;
    reach: number;
    /** Time the wave takes to rise or fall, in milliseconds. */
    duration: number;
    /** False while the dock must stay flat: drag, open menu, fullscreen, animations disabled. */
    allowed: boolean;
}

export interface DockMagnificationHost {
    /** Visible dock items, all allocated by the same parent. */
    items(): readonly MagnifiedItem[];
    /** Up-to-date geometry and settings, or null while the dock is hidden or gone. */
    layout(): DockMagnificationLayout | null;
    surfaceChanged(shift: number, growth: number): void;
    itemsChanged(): void;
}

export interface DockMagnificationClock {
    /** Runs the callback once before the next frame is drawn. Returns the function that cancels it. */
    requestFrame(callback: () => void): () => void;
    /** Runs the callback once a frame's time later, without asking for a frame. Returns the function that cancels it. */
    requestPoll(callback: () => void): () => void;
    /** Monotonic time in milliseconds. */
    now(): number;
    /** Pointer position in stage coordinates. */
    pointer(): readonly number[];
}

const FIRST_STEP_MS = 16;
const LONGEST_STEP_MS = 50;

/**
 * Drives the magnification of one dock.
 *
 * The pointer is sampled once per frame while it is over the dock, so the wave
 * follows it exactly, including across the gaps between icons where no pointer
 * event reaches the dock. Only the strength of the wave is eased over time.
 */
export class DockMagnification {
    private readonly applied = new WeakMap<MagnifiedActor, {scale: number; shift: number}>();
    private pending: (() => void) | null = null;
    private lastTick: number | null = null;
    private level = 0;
    private anchor = 0;
    private active = false;
    private surfaceShift = 0;
    private surfaceGrowth = 0;
    private destroyed = false;

    constructor(
        private readonly clock: DockMagnificationClock,
        private readonly host: DockMagnificationHost,
        private readonly vertical: boolean,
    ) {}

    /** Strength of the wave, from 0 (flat) to 1 (fully magnified). */
    get intensity(): number {
        return this.level;
    }

    /** Whether the pointer currently drives the wave. */
    get engaged(): boolean {
        return this.active;
    }

    /** Wakes the frame loop; safe to call from any hover, layout or settings notification. */
    refresh(): void {
        this.schedule(true);
    }

    private schedule(frame: boolean): void {
        if (this.destroyed || this.pending)
            return;
        const run = () => {
            this.pending = null;
            this.tick();
        };
        this.pending = frame ? this.clock.requestFrame(run) : this.clock.requestPoll(run);
    }

    /** Flattens the dock immediately, for example before hiding it or starting a drag. */
    reset(): void {
        this.stop();
        if (!this.destroyed)
            this.settle(this.host.items());
    }

    /** Stops the loop without touching actors, which may already be disposed. */
    destroy(): void {
        this.stop();
        this.destroyed = true;
    }

    private stop(): void {
        this.pending?.();
        this.pending = null;
        this.lastTick = null;
    }

    private settle(items: readonly MagnifiedItem[]): void {
        this.lastTick = null;
        this.level = 0;
        this.active = false;
        this.apply(items, null);
    }

    private tick(): void {
        if (this.destroyed)
            return;
        const items = this.host.items();
        const layout = items.length > 0 ? this.host.layout() : null;
        if (!layout) {
            this.settle(items);
            return;
        }
        const now = this.clock.now();
        const elapsed = this.lastTick === null
            ? FIRST_STEP_MS : Math.min(LONGEST_STEP_MS, Math.max(0, now - this.lastTick));
        this.lastTick = now;

        const axis = this.vertical ? 1 : 0;
        const pointer = this.clock.pointer();
        const surfaceStart = this.vertical ? layout.surface.y : layout.surface.x;
        const surfaceEnd = surfaceStart + (this.vertical ? layout.surface.height : layout.surface.width);
        const origin = layout.origin[axis]!;
        const rest = items.map(({actor, fixed}) => ({
            start: origin + (this.vertical ? actor.y : actor.x),
            size: this.vertical ? actor.height : actor.width,
            fixed,
        }));
        // A widget under the pointer must stay still, so it never starts or keeps the wave.
        const onWidget = items.some(({actor, fixed}, index) => {
            if (!fixed)
                return false;
            const start = rest[index]!.start + (this.applied.get(actor)?.shift ?? 0);
            return pointer[axis]! >= start && pointer[axis]! < start + rest[index]!.size;
        });
        this.active = layout.allowed && layout.amplitude > 0 && layout.reach > 0 && !onWidget &&
            this.pointerOnDock(layout, items, pointer[0]!, pointer[1]!);
        // The wave deflates where the pointer left it instead of chasing a pointer that is gone.
        if (this.active)
            this.anchor = Math.max(surfaceStart, Math.min(surfaceEnd, pointer[axis]!));
        this.level = approachIntensity(this.level, this.active ? 1 : 0, elapsed, wavePace(this.active, layout.duration));

        const changed = this.apply(items, this.level > 0 ? computeMagnificationWave({
            items: rest,
            pointer: this.anchor,
            amplitude: layout.amplitude * this.level,
            reach: layout.reach,
            surfaceStart,
            surfaceEnd,
        }) : null);

        // A frame that draws nothing ends at once: asking for the next one from a still wave would spin the Shell.
        if (this.active || this.level > 0)
            this.schedule(changed);
        else
            this.lastTick = null;
    }

    private pointerOnDock(layout: DockMagnificationLayout, items: readonly MagnifiedItem[],
        x: number, y: number): boolean {
        if (!rectangleContains(layout.bounds, x, y))
            return false;
        const {surface} = layout;
        const magnified = this.vertical
            ? {x: surface.x, y: surface.y + this.surfaceShift,
                width: surface.width, height: surface.height + this.surfaceGrowth}
            : {x: surface.x + this.surfaceShift, y: surface.y,
                width: surface.width + this.surfaceGrowth, height: surface.height};
        // A magnified icon reaches above the surface: its own hover state keeps it engaged.
        return rectangleContains(magnified, x, y) || items.some(item => item.actor.hover === true);
    }

    private apply(items: readonly MagnifiedItem[], wave: MagnificationWave | null): boolean {
        let changed = false;
        items.forEach(({actor}, index) => {
            const scale = wave?.scales[index] ?? 1;
            const shift = wave?.shifts[index] ?? 0;
            const previous = this.applied.get(actor);
            if ((previous?.scale ?? 1) === scale && (previous?.shift ?? 0) === shift)
                return;
            actor.set_scale(scale, scale);
            if (this.vertical)
                actor.translation_y = shift;
            else
                actor.translation_x = shift;
            this.applied.set(actor, {scale, shift});
            changed = true;
        });
        const surfaceShift = wave?.surfaceShift ?? 0;
        const surfaceGrowth = wave?.surfaceGrowth ?? 0;
        if (surfaceShift !== this.surfaceShift || surfaceGrowth !== this.surfaceGrowth) {
            this.surfaceShift = surfaceShift;
            this.surfaceGrowth = surfaceGrowth;
            this.host.surfaceChanged(surfaceShift, surfaceGrowth);
        }
        if (changed)
            this.host.itemsChanged();
        return changed;
    }
}
