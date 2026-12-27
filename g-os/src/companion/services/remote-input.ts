import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { typeShortcut } from '../../core/services/typed-keys.ts';

const { PRESSED, RELEASED } = Clutter.ButtonState;
const CONTROLS: Readonly<Record<string, number>> = { '\n': Clutter.KEY_Return, '\t': Clutter.KEY_Tab, '\b': Clutter.KEY_BackSpace };
/** What a key takes to reach the application, in µs. */
const KEY_TIME = 40_000;

/** The touchpad and the keyboard of the application, as devices of the computer. */
export class RemoteInput {
  private pointer: Clutter.VirtualInputDevice | null = null;
  private keyboard: Clutter.VirtualInputDevice | null = null;
  private readonly held = new Set<number>();
  private readonly waiting: (() => void)[] = [];
  /** When the last key was sent. */
  private pressed = 0;
  private pause = 0;

  /** Before the first touch: what is sent to a device that has just been made is lost. */
  prepare(): void {
    this.pointer ??= this.create(Clutter.InputDeviceType.POINTER_DEVICE);
    this.keyboard ??= this.create(Clutter.InputDeviceType.KEYBOARD_DEVICE);
  }

  move(x: number, y: number): void {
    this.pointer?.notify_relative_motion(GLib.get_monotonic_time(), x, y);
  }

  scroll(x: number, y: number, end: boolean): void {
    const finish = end ? Clutter.ScrollFinishFlags.HORIZONTAL | Clutter.ScrollFinishFlags.VERTICAL : Clutter.ScrollFinishFlags.NONE;
    this.pointer?.notify_scroll_continuous(GLib.get_monotonic_time(), x, y, Clutter.ScrollSource.FINGER, finish);
  }

  button(button: number, down: boolean): void {
    if (down === this.held.has(button)) return;
    if (down) this.held.add(button);
    else this.held.delete(button);
    this.pointer?.notify_button(GLib.get_monotonic_time(), button, down ? PRESSED : RELEASED);
  }

  /** Text and control characters, in the order they were typed. */
  type(text: string): void {
    this.waiting.push(...text.split(/([\n\t\b])/).filter(Boolean).map((part) => () => this.write(part)));
    this.drain();
  }

  shortcut(accelerator: string): void {
    this.waiting.push(() => {
      typeShortcut(accelerator);
      this.pressed = GLib.get_monotonic_time();
    });
    this.drain();
  }

  /** Nothing stays pressed when the device leaves. */
  release(): void {
    for (const button of [...this.held]) this.button(button, false);
  }

  dispose(): void {
    this.release();
    if (this.pause) GLib.source_remove(this.pause);
    this.pause = 0;
    this.waiting.length = 0;
    this.pointer?.run_dispose();
    this.keyboard?.run_dispose();
    this.pointer = this.keyboard = null;
  }

  /**
   * A key takes the long way, through the input thread and IBus, where a text goes straight to the application: without a
   * pause after a key, the text that follows it would come first.
   */
  private drain(): void {
    if (this.pause) return;
    while (this.waiting.length > 0) {
      const left = this.pressed + KEY_TIME - GLib.get_monotonic_time();
      if (left > 0) {
        this.pause = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.ceil(left / 1000), () => {
          this.pause = 0;
          this.drain();
          return GLib.SOURCE_REMOVE;
        });
        return;
      }
      this.waiting.shift()!();
    }
  }

  /** Text goes through the input method, whatever the layout of the keyboard; an application without one gets keys. */
  private write(part: string): void {
    const control = CONTROLS[part];
    const method = Main.inputMethod as any;
    if (control) this.press(control);
    else if (method.currentFocus) method.commit(part);
    else for (const letter of part) this.press(Clutter.unicode_to_keysym(letter.codePointAt(0) as any));
  }

  private create(type: Clutter.InputDeviceType): Clutter.VirtualInputDevice {
    return global.stage.context.get_backend().get_default_seat().create_virtual_device(type);
  }

  private press(key: number): void {
    this.keyboard?.notify_keyval(GLib.get_monotonic_time(), key, Clutter.KeyState.PRESSED);
    this.keyboard?.notify_keyval(GLib.get_monotonic_time(), key, Clutter.KeyState.RELEASED);
    this.pressed = GLib.get_monotonic_time();
  }
}
