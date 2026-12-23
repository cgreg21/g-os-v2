import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import { NOTE_MAX_LENGTH, scrollTo } from './notes-format.ts';

/** The parts of the St entry and of the St scroll view used here. */
export interface NoteEntry {
  readonly clutter_text: {
    readonly y: number;
    readonly cursor_position: number;
    max_length: number;
    line_wrap: boolean;
    line_wrap_mode: number;
    set_single_line_mode(single: boolean): void;
    has_key_focus(): boolean;
    delete_selection(): boolean;
    insert_unichar(character: string): void;
    position_to_coords(position: number): [known: boolean, x: number, y: number, height: number];
  };
  readonly width: number;
  reactive: boolean;
  min_height: number;
  min_height_set: boolean;
  natural_height: number;
  natural_height_set: boolean;
  get_preferred_height(width: number): [minimum: number, natural: number];
  get_text(): string;
  set_text(text: string): void;
  grab_key_focus(): void;
}
export interface NoteScroll {
  readonly vadjustment: { value: number; readonly page_size: number };
  add_action(action: unknown): void;
  get_transformed_position(): [x: number, y: number];
  get_transformed_size(): [width: number, height: number];
}

interface PointerEvent {
  get_coords(): [x: number, y: number];
  get_state(): number;
}

type Connect = (object: unknown, signal: string, callback: (...args: any[]) => unknown) => unknown;

/** Space kept around the line of the cursor, in pixels. */
const MARGIN = 6;

/** The field of the note: several lines that scroll, and the cursor always in sight while writing. */
export class NoteEditor {
  private entry: NoteEntry | null = null;
  private scroll: NoteScroll | null = null;
  private fitting: ReturnType<typeof setTimeout> | undefined;

  /** `connect` disconnects by itself when g-os destroys the widget. */
  constructor(private readonly connect: Connect, private readonly changed: (text: string) => void) {}

  attachEntry(entry: NoteEntry, text: string): void {
    this.entry = entry;
    const field = entry.clutter_text;
    field.set_single_line_mode(false);
    field.line_wrap = true;
    field.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
    field.max_length = NOTE_MAX_LENGTH;
    entry.set_text(text);
    this.connect(field, 'text-changed', () => {
      this.fit();
      this.changed(entry.get_text());
    });
    // The width comes while the card is laid out: the height has to wait for the end of it.
    this.connect(field, 'notify::width', () => {
      clearTimeout(this.fitting);
      this.fitting = setTimeout(() => this.fit(), 0);
    });
    this.connect(field, 'cursor-changed', () => this.follow());
    // GNOME Shell validates the field at Return, even with several lines: start a new line instead.
    this.connect(field, 'activate', () => {
      field.delete_selection();
      field.insert_unichar('\n');
    });
  }

  attachScroll(scroll: NoteScroll): void {
    this.scroll = scroll;
    // The text gets its new height after the cursor has moved.
    this.connect(scroll.vadjustment, 'changed', () => this.follow());
    this.connect(scroll, 'motion-event', (_scroll: unknown, event: PointerEvent) => this.release(event));
    // A click under a short note writes at its end.
    const click = new Clutter.ClickGesture();
    click.connect('recognize', () => this.entry?.grab_key_focus());
    scroll.add_action(click);
  }

  show(text: string): void {
    if (this.entry && this.entry.get_text() !== text) this.entry.set_text(text);
  }

  dispose(): void {
    clearTimeout(this.fitting);
  }

  /**
   * An St entry asks for one line at least: without the height of its text, nothing would scroll. Both heights are set:
   * the Shell stops when the natural one becomes smaller than the minimum, as when the style of the field changes.
   */
  private fit(): void {
    const { entry } = this;
    if (!entry || entry.width <= 0) return;
    entry.min_height_set = false;
    entry.natural_height_set = false;
    const [, height] = entry.get_preferred_height(entry.width);
    entry.natural_height = height;
    entry.min_height = height;
  }

  /**
   * GNOME Shell takes the hidden part of a scrolled field for the field itself: above and under the card, it would keep
   * the clicks for the buttons of the title or for the desktop. Give the pointer back as soon as it leaves the card.
   */
  private release(event: PointerEvent): boolean {
    const { entry, scroll } = this;
    const selecting = event.get_state() & Clutter.ModifierType.BUTTON1_MASK;
    if (entry && scroll && !selecting) {
      const [x, y] = event.get_coords();
      const [left, top] = scroll.get_transformed_position();
      const [width, height] = scroll.get_transformed_size();
      if (x < left || x >= left + width || y < top || y >= top + height) {
        entry.reactive = false;
        entry.reactive = true;
      }
    }
    return Clutter.EVENT_PROPAGATE;
  }

  private follow(): void {
    const field = this.entry?.clutter_text;
    if (!field?.has_key_focus() || !this.scroll) return;
    const [known, , y, height] = field.position_to_coords(field.cursor_position);
    if (!known) return;
    const { vadjustment } = this.scroll;
    const value = scrollTo(vadjustment.value, vadjustment.page_size, y - MARGIN, y + field.y + height + MARGIN);
    if (value !== vadjustment.value) vadjustment.value = value;
  }
}
