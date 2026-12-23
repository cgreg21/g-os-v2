import type Clutter from 'gi://Clutter';
import type GLib from 'gi://GLib';
import { computed, signal } from 'gnome-extension-framework/runtime';
import { withSnippet, type Snippet } from '../../common/models/snippets.ts';
import { copiedSentence, readReminder } from '../../reminders/models/reminder-text.ts';

export interface CopiedImage {
  /** The PNG. */
  readonly bytes: GLib.Bytes;
  readonly width: number;
  readonly height: number;
  readonly thumbnail: Clutter.Content;
}

/** What was copied, or can be: a text, or an image with an empty text. */
export interface ClipboardEntry {
  readonly id: number;
  /** The name of a text of the user; empty for the others. */
  readonly title: string;
  readonly text: string;
  readonly image: CopiedImage | null;
  readonly pinned: boolean;
}

/** What the list shows: the copies, the texts of the user, or the colours taken from the screen. */
export type ClipboardTab = 'copies' | 'texts' | 'colors';
export const TABS: readonly { readonly id: ClipboardTab; readonly title: string }[] = [
  { id: 'copies', title: 'Copies' }, { id: 'texts', title: 'Textes' }, { id: 'colors', title: 'Couleurs' },
];

/** All the images kept, together: the history lives in the memory of the Shell. */
export const IMAGES_LIMIT = 64 * 1024 * 1024;
const THUMBNAIL = { width: 160, height: 72 };
const PREVIEW_LINES = 3;
const PREVIEW_LENGTH = 200;

/** Marks what a password manager copies; whatever its value, it is never read. */
const SECRET = 'x-kde-passwordManagerHint';
/** Copied files: a text would paste their paths instead of the files. */
const FILES = ['x-special/gnome-copied-files', 'application/vnd.portal.filetransfer', 'application/vnd.portal.files'];
const READABLE = ['text/plain;charset=utf-8', 'UTF8_STRING', 'text/plain', 'image/png'];

/** The type to read among those an application offers, or null when the history must not keep the copy. */
export function readableType(types: readonly string[]): string | null {
  if (types.includes(SECRET) || FILES.some((type) => types.includes(type))) return null;
  return READABLE.find((type) => types.includes(type)) ?? null;
}

/** The size written in the header of a PNG, or null for another content. */
export function pngSize(data: Uint8Array): { width: number; height: number } | null {
  if (data.length < 24 || data[0] !== 0x89 || data[1] !== 0x50 || data[2] !== 0x4e || data[3] !== 0x47) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** The size of an image in the list: it keeps its shape, and a small one is not enlarged. */
export function thumbnailSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, THUMBNAIL.width / width, THUMBNAIL.height / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The first lines that hold something, without the indentation they share. */
export function previewText(text: string): string {
  const lines = text.slice(0, 4000).split(/\r?\n/).filter((line) => line.trim()).slice(0, PREVIEW_LINES)
    .map((line) => line.replaceAll('\t', '    ').trimEnd());
  const indent = Math.min(...lines.map((line) => line.length - line.trimStart().length));
  return lines.map((line) => line.slice(indent, indent + PREVIEW_LENGTH)).join('\n');
}

/** The copies of the session, the latest first, the texts and the colours, and what the open list shows of them. */
export class ClipboardHistory {
  readonly tab = signal<ClipboardTab>('copies');
  readonly snippets = signal<readonly Snippet[]>([]);
  readonly colors = signal<readonly string[]>([]);
  readonly entries = signal<readonly ClipboardEntry[]>([]);
  readonly query = signal('');
  private readonly selected = signal(0);
  private nextId = 1;

  /** The entries that match the search, the pinned ones first. */
  readonly shown = computed(() => {
    const query = this.query.get().trim().toLocaleLowerCase();
    const matching = this.listed().filter(({ title, text, image }) => (image ? 'image' : `${title}\n${text}`.toLocaleLowerCase()).includes(query));
    return [...matching.filter((entry) => entry.pinned), ...matching.filter((entry) => !entry.pinned)];
  });
  readonly current = computed<ClipboardEntry | null>(() => {
    const shown = this.shown.get();
    return shown[Math.min(this.selected.get(), shown.length - 1)] ?? null;
  });
  /** Whether "Tout effacer" has something to erase. */
  readonly clearable = computed(() => this.tab.get() === 'copies' && this.entries.get().some((entry) => !entry.pinned));

  /** Adds a copy at the top, or moves it there when it is already known. */
  add(copy: { text: string } | { image: CopiedImage }, limit: number): void {
    const image = 'image' in copy ? copy.image : null;
    const text = 'text' in copy ? copy.text : '';
    if (!image && !text.trim()) return;
    const entries = this.entries.get();
    const known = entries.find((entry) => image ? entry.image?.bytes.equal(image.bytes) : !entry.image && entry.text === text);
    if (known && known === entries[0]) return;
    const added = known ?? { id: this.nextId++, title: '', text, image, pinned: false };
    this.entries.set(kept([added, ...entries.filter((entry) => entry !== known)], limit));
  }

  /** Forgets the oldest copies beyond a new limit. */
  trim(limit: number): void {
    this.entries.set(kept(this.entries.get(), limit));
  }

  /** Pins an entry, or not; it moves in the list, and the selection stays on the entry it was on. */
  togglePin(id: number): void {
    const current = this.current.get()?.id;
    this.entries.set(this.entries.get().map((entry) => entry.id === id ? { ...entry, pinned: !entry.pinned } : entry));
    this.selected.set(Math.max(0, this.shown.get().findIndex((entry) => entry.id === current)));
  }

  /** Whether a line can become a reminder: a text, not a colour or an image. */
  isSentence(entry: ClipboardEntry): boolean {
    return this.tab.get() !== 'colors' && !entry.image;
  }

  /** Whether a line says when, such as "réunion jeudi à 14 h". */
  hasMoment(entry: ClipboardEntry): boolean {
    return this.isSentence(entry) && readReminder(copiedSentence(entry.text), new Date()) !== null;
  }

  remove(id: number): void {
    const { tab, entries, snippets, colors } = this;
    if (tab.get() === 'copies') entries.set(entries.get().filter((entry) => entry.id !== id));
    else if (tab.get() === 'texts') snippets.set(snippets.get().filter((_, index) => index !== id));
    else colors.set(colors.get().filter((_, index) => index !== id));
  }

  /** Keeps a copied text among those of the user. */
  keep({ text }: ClipboardEntry): void {
    this.snippets.set(withSnippet(this.snippets.get(), { title: '', text }));
  }

  /** Erases everything but the pinned entries. */
  clear(): void {
    this.entries.set(this.entries.get().filter((entry) => entry.pinned));
  }

  /** The entries of the tab in use. A text or a colour has its place in its list as an identity. */
  private listed(): readonly ClipboardEntry[] {
    const entry = (id: number, title: string, text: string): ClipboardEntry => ({ id, title, text, image: null, pinned: false });
    switch (this.tab.get()) {
      case 'copies': return this.entries.get();
      case 'texts': return this.snippets.get().map(({ title, text }, index) => entry(index, title, text));
      case 'colors': return this.colors.get().map((color, index) => entry(index, '', color));
    }
  }

  /** Back to the whole list of the copies, on its first line. */
  open(): void {
    this.show('copies');
    this.search('');
  }

  show(tab: ClipboardTab): void {
    this.tab.set(tab);
    this.selected.set(0);
  }

  /** Shows the next tab (1) or the previous one (-1). */
  turn(step: number): void {
    const index = TABS.findIndex(({ id }) => id === this.tab.get());
    this.show(TABS[(index + step + TABS.length) % TABS.length]!.id);
  }

  search(query: string): void {
    this.query.set(query);
    this.selected.set(0);
  }

  /** Selects the next (1) or the previous (-1) line, from one end of the list to the other. */
  move(step: number): void {
    const { length } = this.shown.get();
    if (length === 0) return;
    this.selected.set((Math.min(this.selected.get(), length - 1) + step + length) % length);
  }
}

/** The pinned entries, and the latest others within the number and the memory allowed. */
function kept(entries: readonly ClipboardEntry[], limit: number): readonly ClipboardEntry[] {
  let count = 0;
  let size = 0;
  return entries.filter(({ pinned, image }) => {
    size += image?.bytes.get_size() ?? 0;
    return pinned || (++count <= limit && (!image || size <= IMAGES_LIMIT));
  });
}
