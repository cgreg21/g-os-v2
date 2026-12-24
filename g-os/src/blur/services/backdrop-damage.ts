import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import type Clutter from 'gi://Clutter';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import type {Area} from '../../core/models/backdrop-areas.js';
import {currentQuality, hasBackdrops, redrawBackdropsOver} from '../../core/services/backdrop-registry.js';

/** Everything that changes where a window is, and how it shows. */
const CHANGES = ['notify::allocation', 'notify::visible', 'notify::opacity',
    'notify::translation-x', 'notify::translation-y', 'notify::scale-x', 'notify::scale-y'] as const;

/**
 * Redraws a blur with the window behind it. GNOME only redraws the part of the window that changed, but a blur
 * spreads this change further. It follows a window that moves in the same frame; what the window draws, such as a
 * video, comes a few times less often: redrawing whole blurs for each of its frames costs more than the video.
 */
export class BackdropDamage {
    private readonly scope = new ResourceScope();
    private readonly windows = new Map<Clutter.Actor, ResourceScope>();
    /** What to do for the windows that drew something since the last time. */
    private readonly drawn = new Map<Clutter.Actor, () => void>();
    private timer = 0;

    constructor(private readonly group: Clutter.Actor) {
        this.scope.connect(group, 'child-added', (_group, child) => this.watch(child as Clutter.Actor));
        this.scope.connect(group, 'child-removed', (_group, child) => this.unwatch(child as Clutter.Actor));
        for (const child of group.get_children())
            this.watch(child);
    }

    private watch(actor: Clutter.Actor): void {
        if (!(actor instanceof Meta.WindowActor) || this.windows.has(actor))
            return;
        const scope = new ResourceScope();
        let last: Area | null = null;
        const changed = () => {
            if (!hasBackdrops())
                return;
            const [x, y] = actor.get_transformed_position();
            const [width, height] = actor.get_transformed_size();
            const area = actor.mapped && width > 0 && height > 0 ? {x, y, width, height} : null;
            const moved = !area || !last || last.x !== x || last.y !== y || last.width !== width || last.height !== height;
            // What a window shows is above its own blur, but the blur follows the window.
            const above = (backdrop: Clutter.Actor) => moved && actor.contains(backdrop) || this.isAbove(backdrop, actor);
            // The place that the window leaves changes too.
            if (last && moved)
                redrawBackdropsOver(last, above);
            if (area)
                redrawBackdropsOver(area, above);
            last = area;
        };
        for (const signal of CHANGES)
            scope.connect(actor, signal as 'notify::allocation', changed);
        scope.connect(actor, 'damaged', () => {
            this.drawn.set(actor, changed);
            this.timer ||= GLib.timeout_add(GLib.PRIORITY_DEFAULT, currentQuality().period, () => {
                this.timer = 0;
                for (const follow of this.drawn.values())
                    follow();
                this.drawn.clear();
                return GLib.SOURCE_REMOVE;
            });
        });
        this.windows.set(actor, scope);
    }

    /** Everything out of the group of windows is above them; the blur of a window is above the windows under it. */
    private isAbove(backdrop: Clutter.Actor, window: Clutter.Actor): boolean {
        if (!this.group.contains(backdrop))
            return true;
        for (let next = window.get_next_sibling(); next; next = next.get_next_sibling()) {
            if (next.contains(backdrop))
                return true;
        }
        return false;
    }

    private unwatch(actor: Clutter.Actor): void {
        this.windows.get(actor)?.dispose();
        this.windows.delete(actor);
        this.drawn.delete(actor);
    }

    destroy(): void {
        this.scope.dispose();
        if (this.timer)
            GLib.source_remove(this.timer);
        this.timer = 0;
        for (const actor of [...this.windows.keys()])
            this.unwatch(actor);
    }
}
