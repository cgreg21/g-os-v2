import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import type Meta from 'gi://Meta';

/** Leaves the window the time to get the keyboard back once a menu or a list is closed. */
const FOCUS_DELAY = 120;
const MODIFIERS: Readonly<Record<string, number>> = {
  Primary: Clutter.KEY_Control_L, Shift: Clutter.KEY_Shift_L, Alt: Clutter.KEY_Alt_L, Super: Clutter.KEY_Super_L,
};

let keyboard: Clutter.VirtualInputDevice | null = null;

/** Terminals take Shift too in their shortcuts. The drop-down one of g-os has no application, only a name. */
export function isTerminal(window: Meta.Window): boolean {
  const info = Shell.WindowTracker.get_default().get_window_app(window)?.get_app_info();
  return Boolean(info?.get_categories()?.split(';').includes('TerminalEmulator')) || window.get_wm_class() === 'Terminal';
}

/** Types a shortcut (`<Primary><Shift>v`) in the window that has the keyboard. */
export function typeShortcut(accelerator: string): void {
  const names = [...accelerator.matchAll(/<([^>]+)>/g)].map((match) => match[1]!);
  const key = (Clutter as unknown as Record<string, number>)[`KEY_${accelerator.replace(/<[^>]+>/g, '')}`];
  if (key === undefined) return;
  keyboard ??= global.stage.context.get_backend().get_default_seat().create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
  const keys = [...names.flatMap((name) => MODIFIERS[name] ?? []), key];
  const time = GLib.get_monotonic_time();
  for (const value of keys) keyboard.notify_keyval(time, value, Clutter.KeyState.PRESSED);
  for (const value of keys.reverse()) keyboard.notify_keyval(time, value, Clutter.KeyState.RELEASED);
}

/** Types the shortcut `choose` gives for the window that will have the keyboard, if any. Returns what cancels it. */
export function typeSoon(choose: (window: Meta.Window) => string | null): () => void {
  let source = GLib.timeout_add(GLib.PRIORITY_DEFAULT, FOCUS_DELAY, () => {
    source = 0;
    const window = global.display.focus_window;
    const accelerator = window && choose(window);
    if (accelerator) typeShortcut(accelerator);
    return GLib.SOURCE_REMOVE;
  });
  return () => {
    if (source) GLib.source_remove(source);
    source = 0;
  };
}
