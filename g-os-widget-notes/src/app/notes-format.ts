/** Formats of the notes widget, kept apart from GJS so they can be tested with Node. */

/** Longest note kept in the state (characters). */
export const NOTE_MAX_LENGTH = 4000;

/** Shown when the note is empty. */
export const EMPTY_NOTE = 'Note vide';

/** The first line of the note, for the top bar and the Dock. */
export function noteFirstLine(text: string | undefined): string {
  return text?.split('\n')[0] || EMPTY_NOTE;
}

/** The note as saved: cut to the maximum length. */
export function clampNote(text: string): string {
  return text.slice(0, NOTE_MAX_LENGTH);
}

/** The classes of the card frame, as g-os gives them to the utility widgets. */
export function cardClasses(target: string, widget: string): string {
  const frame = target === 'desktop' ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
  return `${frame} card ${widget}-widget`;
}
