import St from 'gi://St';
import {
  Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext, type StActor,
} from 'gnome-extension-framework/runtime';
import { NoteEditor, type NoteEntry, type NoteScroll } from './note-editor.ts';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import { edited, eraseOrRestore, noteHeight, notesCompact, type NotesState } from './notes-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface NotesConfig {
  readonly title: string;
  readonly [key: string]: string | number | boolean;
}

/** Rows of the grid: the ones of widget.json unless the widget was resized, and those of a menu. */
const DEFAULT_ROWS = 8;
/** Milliseconds during which the copy is confirmed. */
const COPIED_DELAY = 1500;

@Component({ selector: 'g-os-notes-widget', templateUrl: './widget.component.gtpl' })
export default class NotesWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'notes-widget';
  readonly context = input.required<GosWidgetContext<NotesConfig, NotesState>>();
  readonly copied = signal(false);
  private header: StActor | null = null;
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly editor = new NoteEditor(
    (object, name, callback) => this.context().api.connect(object as never, name, callback),
    (text) => this.context().state.set(edited(this.context().state.get(), text)),
  );

  readonly refs = {
    header: (header: StActor) => { this.header = header; },
    entry: (entry: NoteEntry) => this.editor.attachEntry(entry, this.text()),
    scroll: (scroll: NoteScroll) => this.editor.attachScroll(scroll),
  };

  onInit(): void {
    this.context().api.onCleanup(() => {
      clearTimeout(this.copiedTimer);
      this.editor.dispose();
    });
    // The state changes when g-os restores it, or from another view of this note: the field follows it.
    effect(() => this.editor.show(this.text()));
    const { compact, compactFormat } = this.context().api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(notesCompact(this.text(), this.title(), compactFormat)));
  }

  /** The card header is the drag handle on the desktop. */
  dragHandle(): StActor | undefined {
    return this.isDesktop() ? this.header ?? undefined : undefined;
  }

  title(): string {
    return this.context().config.title || 'Notes';
  }

  text(): string {
    return this.context().state.get().text ?? '';
  }

  height(): number {
    const { instance, raw } = this.context();
    return noteHeight((raw as { panel?: boolean }).panel ? DEFAULT_ROWS : Number(instance.rows) || DEFAULT_ROWS);
  }

  canRestore(): boolean {
    return !this.text() && Boolean(this.context().state.get().erased);
  }

  eraseOrRestore(): void {
    this.context().state.set(eraseOrRestore(this.context().state.get()));
  }

  copy(): void {
    St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, this.text());
    this.copied.set(true);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), COPIED_DELAY);
  }
}
