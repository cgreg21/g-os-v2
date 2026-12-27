import St from 'gi://St';
import { isTerminal, typeSoon } from '../../core/services/typed-keys.ts';
import type { ClipboardEntry } from '../models/clipboard-history.ts';

/** Puts an entry back on the clipboard. */
export function copyEntry({ text, image }: ClipboardEntry): void {
  const clipboard = St.Clipboard.get_default();
  if (image) clipboard.set_content(St.ClipboardType.CLIPBOARD, 'image/png', image.bytes);
  else clipboard.set_text(St.ClipboardType.CLIPBOARD, text);
}

/** Types the paste shortcut in the window that has the keyboard, if any. Returns what cancels it. */
export const pasteSoon = (): (() => void) =>
  typeSoon((window) => (isTerminal(window) ? '<Primary><Shift>v' : '<Primary>v'));
