import { computed, signal } from 'gnome-extension-framework/runtime';
import { cardGrid } from './tiles.ts';
import type { WindowLayout } from './window-layouts.ts';

export interface LayoutRow {
  readonly key: number;
  readonly cards: readonly { readonly index: number; readonly layout: WindowLayout }[];
}

/** The saved layouts in rows of cards, the one the keyboard is on, and the one about to be removed. */
export class LayoutsState {
  readonly layouts;
  readonly index = signal(0);
  /** Removing takes two presses: the first one only sets this. */
  readonly removing = signal<WindowLayout | null>(null);
  /** The rows keep the same cards while the choice moves. */
  readonly rows = computed<readonly LayoutRow[]>(() => {
    const cards = this.layouts.get().map((layout, index) => ({ index, layout }));
    const { columns } = this;
    return Array.from({ length: Math.ceil(cards.length / columns) }, (_, row) => ({ key: row, cards: cards.slice(row * columns, (row + 1) * columns) }));
  });
  readonly columns: number;
  readonly cardWidth: number;

  constructor(layouts: readonly WindowLayout[], width: number, largest: number, private readonly removed: (layouts: readonly WindowLayout[]) => void) {
    this.layouts = signal(layouts);
    const { columns, cardWidth } = cardGrid(width, largest);
    this.columns = columns;
    this.cardWidth = cardWidth;
  }

  selected(): WindowLayout | null {
    return this.layouts.get()[this.index.get()] ?? null;
  }

  /** Moves by a number of cards, and stays at the ends of the list. */
  move(step: number): void {
    this.removing.set(null);
    this.index.set(Math.max(0, Math.min(this.layouts.get().length - 1, this.index.get() + step)));
  }

  remove(layout: WindowLayout): void {
    if (this.removing.get() !== layout) {
      this.removing.set(layout);
      return;
    }
    this.removing.set(null);
    this.layouts.set(this.layouts.get().filter((other) => other !== layout));
    this.move(0);
    this.removed(this.layouts.get());
  }
}
