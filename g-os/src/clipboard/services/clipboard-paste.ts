import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import type Meta from 'gi://Meta';
import type { ClipboardEntry } from '../models/clipboard-history.ts';

/** Leaves the window the time to get the keyboard back once the list is closed. */
const FOCUS_DELAY = 120;

let keyboard: Clutter.VirtualInputDevice | null = null;

/** Puts an entry back on the clipboard. */
export function copyEntry({ text, image }: ClipboardEntry): void {
  const clipboard = St.Clipboard.get_default();
  if (image) clipboard.set_content(St.ClipboardType.CLIPBOARD, 'image/png', image.bytes);
  else clipboard.set_text(St.ClipboardType.CLIPBOARD, text);
}

/** Terminals paste with Ctrl+Shift+V. The drop-down one of g-os has no application, only a name. */
function isTerminal(window: Meta.Window): boolean {
  const info = Shell.WindowTracker.get_default().get_window_app(window)?.get_app_info();
  return Boolean(info?.get_categories()?.split(';').includes('TerminalEmulator')) || window.get_wm_class() === 'Terminal';
}

/** Types the paste shortcut in the window that has the keyboard, if any. Returns what cancels it. */
export function pasteSoon(): () => void {
  let source = GLib.timeout_add(GLib.PRIORITY_DEFAULT, FOCUS_DELAY, () => {
    source = 0;
    const window = global.display.focus_window;
    if (window) typePaste(isTerminal(window));
    return GLib.SOURCE_REMOVE;
  });
  return () => {
    if (source) GLib.source_remove(source);
    source = 0;
  };
}

function typePaste(terminal: boolean): void {
  keyboard ??= global.stage.context.get_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
  const keys = [Clutter.KEY_Control_L, ...(terminal ? [Clutter.KEY_Shift_L] : []), Clutter.KEY_v];
  const time = GLib.get_monotonic_time();
  for (const key of keys) keyboard.notify_keyval(time, key, Clutter.KeyState.PRESSED);
  for (const key of keys.reverse()) keyboard.notify_keyval(time, key, Clutter.KeyState.RELEASED);
}
