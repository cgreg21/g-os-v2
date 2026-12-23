import { computed, signal } from 'gnome-extension-framework/runtime';

/** Something put on the shelf: a file, which stays where it is, or a text. */
export interface ShelfItem {
  readonly id: number;
  /** The address of the file; empty for a text. */
  readonly uri: string;
  /** The text, or the name of the file. */
  readonly text: string;
}

const LINK = /^https?:\/\/\S+$/i;
const NAME_LENGTH = 120;

/** What a line shows: the name of the file, or the beginning of the text. */
export const itemName = ({ uri, text }: ShelfItem): string => uri ? text : text.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH);

/** What the shelf holds, the latest last. Plain data, so it can be tested with Node. */
export class ShelfList {
  readonly items = signal<readonly ShelfItem[]>([]);
  readonly files = computed(() => this.items.get().filter(({ uri }) => uri !== ''));
  private nextId = 1;

  /** Adds files, once each. A browser gives a link as a file: it is kept as a text. */
  addFiles(files: readonly { readonly uri: string; readonly name: string }[]): void {
    for (const { uri, name } of files) {
      if (LINK.test(uri)) this.addText(uri);
      else if (!this.items.get().some((item) => item.uri === uri)) this.add(uri, name);
    }
  }

  addText(text: string): void {
    if (text.trim() && !this.items.get().some((item) => !item.uri && item.text === text)) this.add('', text);
  }

  remove(ids: readonly number[]): void {
    this.items.set(this.items.get().filter(({ id }) => !ids.includes(id)));
  }

  clear(): void {
    this.items.set([]);
  }

  private add(uri: string, text: string): void {
    this.items.set([...this.items.get(), { id: this.nextId++, uri, text }]);
  }
}
