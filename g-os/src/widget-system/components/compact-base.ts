import {computed, signal} from 'gnome-extension-framework/runtime';
import type {CompactControl, CompactView} from '../../../types/compact-view.js';
import {drawProgress, zoomed} from '../services/chart-drawing.ts';
import {compactName, primaryControl} from '../models/compact-view.ts';

/** What the three compact layouts read in the view that the widget gave last. */
export abstract class CompactBase {
    protected readonly view = signal<CompactView>({});
    protected readonly hovered = signal(false);
    /** How many times larger the view is drawn than it is shown: a magnified Dock shrinks it, and never stretches it. */
    readonly zoom = signal(1);
    readonly line = computed(() => zoomed(drawProgress(this.view.get().progress ?? 0), this.zoom.get()));

    show(view: CompactView): void {
        this.view.set(view);
    }

    name(): string {
        return compactName(this.view.get());
    }

    pictures() {
        return this.view.get().pictures ?? [];
    }

    progress(): number | null {
        return this.view.get().progress ?? null;
    }

    control(): CompactControl | null {
        return primaryControl(this.view.get());
    }

    hasTexts(): boolean {
        return Boolean(this.view.get().title);
    }

    hasDetail(): boolean {
        return Boolean(this.view.get().detail);
    }

    style(): string {
        const {color} = this.view.get();
        return color ? `color: ${color};` : '';
    }
}
