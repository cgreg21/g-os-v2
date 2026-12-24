/**
 * Pure model of the dock magnification wave, independent of GNOME actors.
 *
 * The wave is a scale field along the dock axis: every point at `distance`
 * from the pointer is scaled by `1 + amplitude * bump(distance / reach)`.
 * Positions are displaced by the integral of that extra scale between the
 * pointer and the point. Three properties follow directly:
 * - the point under the pointer never moves;
 * - neighbours can never overlap, because the displacement only grows with distance;
 * - the dock grows by the same amount wherever the pointer is.
 *
 * Widgets are rigid: the wave skips them and the gaps next to them, so they
 * move with their neighbours but nothing around them changes size.
 */

import { clamp } from 'gnome-extension-framework/runtime';

export interface MagnificationItem {
    /** Rest position of the leading edge along the dock axis. */
    start: number;
    /** Rest size along the dock axis. */
    size: number;
    /** Fixed items (widgets) are never scaled and keep the gaps around them. */
    fixed?: boolean;
}

export interface MagnificationWaveInput {
    items: readonly MagnificationItem[];
    /** Pointer coordinate along the dock axis. */
    pointer: number;
    /** Extra scale at the pointer; 0 keeps the dock flat. */
    amplitude: number;
    /** Distance from the pointer at which the wave ends. */
    reach: number;
    /** Rest bounds of the visible dock surface along the axis. */
    surfaceStart: number;
    surfaceEnd: number;
}

export interface MagnificationWave {
    scales: number[];
    /** Displacement of each item centre along the dock axis. */
    shifts: number[];
    /** Displacement of the surface leading edge. */
    surfaceShift: number;
    /** Extra length of the surface. */
    surfaceGrowth: number;
}

export interface MagnificationFitInput {
    /** Requested scale of the item under the pointer. */
    peakScale: number;
    reach: number;
    /** Size of a regular item along the dock axis. */
    itemSize: number;
    /** Size of the largest scalable item across the dock axis. */
    crossSize: number;
    /** Free space on each side of the dock along its axis. */
    room: number;
}

export interface MagnificationFit {
    amplitude: number;
    /** Scale actually reached by the item under the pointer. */
    peakScale: number;
    /** Space each dock end needs along the axis. */
    axisHeadroom: number;
    /** Space magnified items need across the axis. */
    crossHeadroom: number;
}

const SETTLED = 0.002;
const SETTLE_RATE = -Math.log(SETTLED);

/** Integral of the raised-cosine bump between 0 and `ratio`, clamped to the wave. */
function bumpIntegral(ratio: number): number {
    const clamped = clamp(ratio, -1, 1);
    return (clamped + Math.sin(Math.PI * clamped) / Math.PI) / 2;
}

/** Share of the amplitude an item centred on the pointer receives on average. */
export function waveCoverage(itemSize: number, reach: number): number {
    if (!(itemSize > 0) || !(reach > 0))
        return 1;
    return 2 * reach * bumpIntegral(itemSize / (2 * reach)) / itemSize;
}

/** Spans the wave must not stretch: each fixed item with the gaps on both of its sides. */
function rigidSpans(items: readonly MagnificationItem[]): {start: number; end: number}[] {
    if (!items.some(item => item.fixed))
        return [];
    const ordered = items.filter(item => Number.isFinite(item.start) && item.size > 0)
        .sort((first, second) => first.start - second.start);
    const spans: {start: number; end: number}[] = [];
    ordered.forEach((item, index) => {
        if (!item.fixed)
            return;
        const previous = ordered[index - 1];
        const next = ordered[index + 1];
        const start = Math.min(item.start, previous ? previous.start + previous.size : item.start);
        const end = Math.max(item.start + item.size, next ? next.start : item.start + item.size);
        const last = spans.at(-1);
        if (last && start <= last.end)
            last.end = Math.max(last.end, end);
        else
            spans.push({start, end});
    });
    return spans;
}

export function computeMagnificationWave(input: MagnificationWaveInput): MagnificationWave {
    const {items, pointer, amplitude, reach, surfaceStart, surfaceEnd} = input;
    const flat = !(amplitude > 0) || !(reach > 0) || !Number.isFinite(pointer);
    const stretch = (position: number) => amplitude * reach * bumpIntegral((position - pointer) / reach);
    const spans = flat ? [] : rigidSpans(items);
    // Stretch the wave would have applied to the rigid spans lying between two positions.
    const skipped = (from: number, to: number) => spans.reduce((total, span) => {
        const start = Math.max(from, span.start);
        const end = Math.min(to, span.end);
        return end > start ? total + stretch(end) - stretch(start) : total;
    }, 0);
    const displacement = (position: number) => {
        if (flat || !Number.isFinite(position))
            return 0;
        return position >= pointer
            ? stretch(position) - skipped(pointer, position)
            : stretch(position) + skipped(position, pointer);
    };
    const scales: number[] = [];
    const shifts: number[] = [];
    for (const item of items) {
        if (item.fixed || !(item.size > 0)) {
            scales.push(1);
            shifts.push(displacement(item.start));
            continue;
        }
        const leading = displacement(item.start);
        const trailing = displacement(item.start + item.size);
        scales.push(1 + (trailing - leading) / item.size);
        shifts.push((leading + trailing) / 2);
    }
    const surfaceShift = displacement(surfaceStart);
    return {scales, shifts, surfaceShift, surfaceGrowth: displacement(surfaceEnd) - surfaceShift};
}

/**
 * Sizes the wave for the available space. When the dock ends cannot move far
 * enough, the peak scale is lowered instead of letting icons leave the dock.
 */
export function fitMagnificationWave(input: MagnificationFitInput): MagnificationFit {
    const {peakScale, reach, itemSize, crossSize, room} = input;
    const flat = {amplitude: 0, peakScale: 1, axisHeadroom: 0, crossHeadroom: 0};
    if (![peakScale, reach, itemSize, crossSize, room].every(Number.isFinite) ||
        peakScale <= 1 || reach <= 0 || itemSize <= 0)
        return flat;
    const coverage = waveCoverage(itemSize, reach);
    const available = Math.max(0, Math.floor(room));
    let extra = peakScale - 1;
    let axisHeadroom = Math.ceil(extra / coverage * reach / 2);
    if (axisHeadroom > available) {
        axisHeadroom = available;
        extra = 2 * available / reach * coverage;
    }
    if (extra <= 0)
        return flat;
    return {
        amplitude: extra / coverage,
        peakScale: 1 + extra,
        axisHeadroom,
        crossHeadroom: Math.ceil(Math.max(itemSize, crossSize) * extra),
    };
}

/** Eases `current` towards `target` so that the change settles within `duration`. */
/** The wave falls back more slowly than it rises: the icons glide back instead of snapping together. */
export const FALL_SLOWDOWN = 1.6;

/** Time the wave takes to settle, in milliseconds: `duration` to rise, longer to fall. */
export function wavePace(active: boolean, duration: number): number {
    return active ? duration : duration * FALL_SLOWDOWN;
}

export function approachIntensity(current: number, target: number, elapsed: number, duration: number): number {
    if (!(duration > 0) || !Number.isFinite(current))
        return target;
    if (!(elapsed > 0))
        return current;
    const next = target + (current - target) * Math.exp(-SETTLE_RATE * elapsed / duration);
    return Math.abs(next - target) < SETTLED ? target : next;
}
