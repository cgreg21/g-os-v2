import Pango from 'gi://Pango';
import {
  Component, effect, input, type GosWidgetContext, type StActor,
} from 'gnome-extension-framework/runtime';
import {cardClasses, clampNote, noteFirstLine, NOTE_MAX_LENGTH} from './notes-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface NotesConfig {
  readonly title: string;
  readonly [key: string]: string | number | boolean;
}

/** The persistent state of the note. */
export interface NotesState {
  readonly text?: string;
  readonly [key: string]: unknown;
}

/** The parts of the multi-line St entry used here. */
interface NoteEntry {
  get_text(): string;
  set_text(text: string): void;
  clutter_text: {
    max_length: number;
    line_wrap: boolean;
    line_wrap_mode: number;
    set_single_line_mode(single: boolean): void;
  };
}

@Component({selector: 'g-os-notes-widget', templateUrl: './widget.component.gtpl'})
export default class NotesWidgetComponent {
  readonly context = input.required<GosWidgetContext<NotesConfig, NotesState>>();
  private entry: NoteEntry | null = null;
  private header: StActor | null = null;

  readonly refs = {
    header: (header: StActor) => { this.header = header; },
    entry: (entry: NoteEntry) => this.attachEntry(entry),
  };

  onInit(): void {
    // The state changes when g-os restores it: the entry follows it.
    effect(() => {
      const text = this.text();
      if (this.entry && this.entry.get_text() !== text) this.entry.set_text(text);
    });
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

  topLine(): string {
    return noteFirstLine(this.text());
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isDock(): boolean {
    return this.context().target === 'dock';
  }

  isSquare(): boolean {
    return this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    return this.isTopbar() ? '' : cardClasses(this.context().target, 'notes');
  }

  clear(): void {
    this.entry?.set_text('');
  }

  private attachEntry(entry: NoteEntry): void {
    this.entry = entry;
    // A multi-line entry that wraps its text, as the desktop note.
    entry.clutter_text.set_single_line_mode(false);
    entry.clutter_text.line_wrap = true;
    entry.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
    entry.clutter_text.max_length = NOTE_MAX_LENGTH;
    entry.set_text(this.text());
    // The widget api disconnects the signal when g-os destroys the widget.
    this.context().api.connect(entry.clutter_text, 'text-changed', () => this.edit(entry.get_text()));
  }

  private edit(text: string): void {
    this.context().state.set({...this.context().state.get(), text: clampNote(text)});
  }
}
