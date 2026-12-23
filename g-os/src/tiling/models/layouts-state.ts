import { computed, signal } from 'gnome-extension-framework/runtime';
import { cardGrid } from './tiles.ts';
import { toggleAuto, toggleStartup, turnWorkspace, type LayoutScreen, type WindowLayout } from './window-layouts.ts';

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

  constructor(
    layouts: readonly WindowLayout[], width: number, largest: number,
    private readonly screens: readonly LayoutScreen[], private readonly changed: (layouts: readonly WindowLayout[]) => void,
  ) {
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
    this.change(this.layouts.get().filter((other) => other !== layout));
  }

  /** Opens a layout by itself with the screens in use, or no longer. */
  toggleAuto(layout: WindowLayout): void {
    this.change(toggleAuto(this.layouts.get(), layout, this.screens));
  }

  /** Opens a layout with the session, or no longer. */
  toggleStartup(layout: WindowLayout): void {
    this.change(toggleStartup(this.layouts.get(), layout));
  }

  /** Opens a layout on the next workspace. */
  turnWorkspace(layout: WindowLayout): void {
    this.change(turnWorkspace(this.layouts.get(), layout));
  }

  private change(layouts: readonly WindowLayout[]): void {
    this.layouts.set(layouts);
    this.move(0);
    this.changed(layouts);
  }
}
