/** Formats of the notes widget, kept apart from GJS so they can be tested with Node. */

/** Longest note kept in the state (characters). */
export const NOTE_MAX_LENGTH = 4000;

/** Shown when the note is empty. */
export const EMPTY_NOTE = 'Note vide';

/** Longest line shown in the top bar (characters): the bar has other items. */
const TOPBAR_LENGTH = 28;

/** The persistent state of the note. */
export interface NotesState {
  readonly text?: string;
  /** The note that was just erased, until something else is written. */
  readonly erased?: string;
  readonly [key: string]: unknown;
}

/** The first written line of the note, for the top bar and the Dock. */
export function noteFirstLine(text: string | undefined): string {
  return text?.split('\n').map((line) => line.trim()).find(Boolean) ?? EMPTY_NOTE;
}

export function topbarLine(text: string | undefined): string {
  const line = [...noteFirstLine(text)];
  return line.length > TOPBAR_LENGTH ? `${line.slice(0, TOPBAR_LENGTH - 1).join('').trimEnd()}…` : line.join('');
}

/** The note after an edit, cut to the maximum length. */
export function edited(state: NotesState, text: string): NotesState {
  return { ...state, text: text.slice(0, NOTE_MAX_LENGTH), erased: text ? '' : state.erased ?? '' };
}

/** Erases the note, or brings back the one that was just erased. */
export function eraseOrRestore(state: NotesState): NotesState {
  return state.text ? { ...state, text: '', erased: state.text } : { ...state, text: state.erased ?? '', erased: '' };
}

/** How far to scroll so that the line of the cursor is visible, all in pixels. */
export function scrollTo(value: number, page: number, top: number, bottom: number): number {
  return Math.max(0, top < value ? top : bottom > value + page ? bottom - page : value);
}

/** Height of the text: a card without its margins (30) and its title (36). */
export const noteHeight = (rows: number): number => Math.max(60, rows * 32 - 66);
