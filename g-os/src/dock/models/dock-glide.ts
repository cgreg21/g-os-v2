/** Where the items and the background of a Dock are at rest, along its axis, in the coordinates of the screen. */
export interface DockRest {
    /** The side of the screen. */
    readonly position: number;
    readonly items: ReadonlyMap<string, {readonly start: number; readonly size: number}>;
    readonly start: number;
    readonly end: number;
}

/** How far an item is from its place when the glide starts. */
export interface ItemGlide {
    readonly offset: number;
    readonly scale: number;
    /** It was not there: it fades in where it is. */
    readonly added: boolean;
}

/** How far a Dock is from its place when the glide starts. */
export interface DockGlide {
    readonly items: ReadonlyMap<string, ItemGlide>;
    readonly start: number;
    readonly end: number;
}

/** A new item grows from this part of its size. */
const ADDED_SCALE = 0.6;

/** The part of the way left to go, from 1 to 0, with a soft end. */
export const glideLeft = (progress: number): number => (1 - Math.min(1, Math.max(0, progress))) ** 3;

const same = (a: number, b: number): boolean => Math.abs(a - b) < 0.5;

export function sameRest(a: DockRest, b: DockRest): boolean {
    return a.position === b.position && same(a.start, b.start) && same(a.end, b.end) && a.items.size === b.items.size &&
        [...b.items].every(([key, {start, size}]) => {
            const other = a.items.get(key);
            return other !== undefined && same(other.start, start) && same(other.size, size);
        });
}

/**
 * The glide from a place to another one. `running` is the glide that is not over yet, with what is left of it: the new one
 * starts from what is on the screen.
 */
export function glideBetween(before: DockRest, after: DockRest, running: DockGlide | null = null, left = 0): DockGlide {
    const items = new Map([...after.items].map(([key, {start, size}]): [string, ItemGlide] => {
        const old = before.items.get(key);
        if (!old)
            return [key, {offset: 0, scale: ADDED_SCALE, added: true}];
        const late = running?.items.get(key);
        return [key, {
            offset: old.start + old.size / 2 + (late?.offset ?? 0) * left - start - size / 2,
            scale: size > 0 ? old.size * (1 + ((late?.scale ?? 1) - 1) * left) / size : 1,
            added: false,
        }];
    }));
    return {items, start: before.start + (running?.start ?? 0) * left - after.start, end: before.end + (running?.end ?? 0) * left - after.end};
}
