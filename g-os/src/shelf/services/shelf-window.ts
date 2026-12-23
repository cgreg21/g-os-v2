import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { signal } from 'gnome-extension-framework/runtime';
import { tuckAway } from '../../common/services/tuck-away.ts';
import type { Rect } from '../models/shelf-place.ts';

const FADE_TIME = 160;

/** The program of the shelf and its window. It outlives the service, so that locking the screen does not empty the shelf. */
export class ShelfWindow {
  /** How many things it holds. */
  readonly count = signal(0);
  /** Where it is on the screen; null while it is hidden. */
  readonly frame = signal<Rect | null>(null);
  window: Meta.Window | null = null;
  private readonly client: Meta.WaylandClient;
  private readonly process: Gio.Subprocess;

  /** `ended` is called when the program stops by itself. */
  constructor(program: string, { width, height }: Rect, ended: (error: unknown) => void) {
    const launcher = new Gio.SubprocessLauncher({ flags: Gio.SubprocessFlags.STDOUT_PIPE });
    this.client = Meta.WaylandClient.new_subprocess(global.context, launcher, ['gjs', '-m', program, `${width}`, `${height}`]);
    launcher.close();
    this.process = this.client.get_subprocess()!;
    this.listen(new Gio.DataInputStream({ base_stream: this.process.get_stdout_pipe()! }));
    this.process.wait_check_async(null, (process, result) => {
      let failure: unknown = null;
      try {
        process!.wait_check_finish(result);
      } catch (error) {
        failure = error;
      }
      this.window = null;
      this.frame.set(null);
      this.count.set(0);
      ended(failure);
    });
  }

  /** Takes its window when it opens; it shows if it was asked for in the meantime. */
  adopt(window: Meta.Window): void {
    if (this.window || !this.client.owns_window(window)) return;
    this.window = window;
    // Out of the Dock, Alt+Tab and the overview, and on every workspace.
    window.hide_from_window_list();
    window.stick();
    const actor = window.get_compositor_private() as Meta.WindowActor;
    Main.wm.skipNextEffect(actor);
    actor.opacity = 0;
    const drawn = actor.connect('first-frame', () => {
      actor.disconnect(drawn);
      window.make_above();
      const frame = this.frame.get();
      if (frame) this.show(frame);
      else tuckAway(window);
    });
  }

  show(frame: Rect): void {
    this.frame.set(frame);
    const { window } = this;
    if (!window) return; // Still starting.
    const actor = window.get_compositor_private() as Meta.WindowActor;
    if (window.minimized) {
      Main.wm.skipNextEffect(actor);
      window.unminimize();
    }
    window.move_resize_frame(true, frame.x, frame.y, frame.width, frame.height);
    window.raise();
    this.fade(actor, 255);
  }

  hide(): void {
    if (!this.frame.get()) return;
    this.frame.set(null);
    const { window } = this;
    if (window) this.fade(window.get_compositor_private() as Meta.WindowActor, 0, () => tuckAway(window));
  }

  end(): void {
    this.process.force_exit();
  }

  private fade(actor: Meta.WindowActor, opacity: number, onComplete?: () => void): void {
    actor.remove_all_transitions();
    (actor as any).ease({ opacity, duration: FADE_TIME, mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete });
  }

  private listen(output: Gio.DataInputStream): void {
    output.read_line_async(GLib.PRIORITY_DEFAULT, null, (_output, result) => {
      const [line] = output.read_line_finish_utf8(result);
      if (line === null) return;
      try {
        const { count, hide } = JSON.parse(line);
        if (count !== undefined) this.count.set(count);
        if (hide) this.hide();
      } catch {
        // Not a message: a line of GTK.
      }
      this.listen(output);
    });
  }
}
