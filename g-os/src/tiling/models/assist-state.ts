import { computed, signal } from 'gnome-extension-framework/runtime';
import { cardGrid } from './tiles.ts';

/** The windows offered for a free zone, in rows of cards, and the one the keyboard is on. */
export class AssistState<Item extends { readonly id: number }> {
  readonly rows: readonly { readonly key: number; readonly items: readonly Item[] }[];
  readonly columns: number;
  readonly cardWidth: number;
  private readonly index = signal(0);
  readonly selected = computed(() => this.items[this.index.get()]!);

  constructor(private readonly items: readonly Item[], width: number) {
    const { columns, cardWidth } = cardGrid(width, items.length);
    this.columns = columns;
    this.cardWidth = cardWidth;
    this.rows = Array.from({ length: Math.ceil(items.length / columns) },
      (_, row) => ({ key: row, items: items.slice(row * columns, (row + 1) * columns) }));
  }

  /** Moves by a number of cards, and stays at the ends of the list. */
  move(step: number): void {
    this.index.set(Math.max(0, Math.min(this.items.length - 1, this.index.get() + step)));
  }
}
