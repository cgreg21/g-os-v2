import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import type { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, connectGObjectSignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { dropTerminalFrame, type Rect } from '../models/drop-terminal.ts';

const ENABLED = 'drop-terminal-enabled';
const BINDING = 'drop-terminal';
const SLIDE_TIME = 200;

/** The running terminal: its process, and its window once the process has opened it. */
interface Terminal {
  readonly client: Meta.WaylandClient;
  readonly process: Gio.Subprocess;
  window: Meta.Window | null;
  /** Whether it is on screen, or sliding towards it. */
  shown: boolean;
}

/** Outside the service: locking the screen stops the extension, but must not end what runs in the terminal. */
let terminal: Terminal | null = null;

/**
 * A terminal that slides down from the top of the screen with a shortcut, and back up with the same one. The Shell
 * cannot draw a terminal, so it is the window of a small GTK program (terminal/drop-terminal.js), started at the first
 * use; hiding it only minimizes it, so its shell goes on.
 */
export class DropTerminalService implements Service {
  private readonly scope = new ResourceScope();
  private bound = false;

  constructor(private readonly extension: Extension, private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED], () => this.sync(), this.scope);
    connectGObjectSignal(global.display, 'window-created', (_display: unknown, window: unknown) => {
      this.adopt(window as Meta.Window);
    }, this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.unbind();
    if (Main.sessionMode.currentMode !== 'unlock-dialog') this.close();
  }

  private sync(): void {
    this.unbind();
    if (!this.settings.bool(ENABLED)) {
      this.close();
      return;
    }
    const action = Main.wm.addKeybinding(BINDING, this.settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
      Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW, () => this.toggle());
    this.bound = action !== Meta.KeyBindingAction.NONE;
  }

  private unbind(): void {
    if (this.bound) Main.wm.removeKeybinding(BINDING);
    this.bound = false;
  }

  private close(): void {
    terminal?.process.force_exit();
    terminal = null;
  }

  private toggle(): void {
    if (!terminal) this.launch();
    else if (!terminal.window) return; // Still starting.
    else if (terminal.shown && !Main.overview.visible) this.hide(terminal, terminal.window);
    else this.show(terminal, terminal.window);
  }

  private launch(): void {
    const { width, height } = this.frame();
    const launcher = new Gio.SubprocessLauncher({ flags: Gio.SubprocessFlags.NONE });
    launcher.set_cwd(GLib.get_home_dir());
    try {
      const client = Meta.WaylandClient.new_subprocess(global.context, launcher,
        ['gjs', '-m', `${this.extension.path}/terminal/drop-terminal.js`, `${width}`, `${height}`]);
      // The launcher holds the terminal's end of the connection: open, it would keep the window of a dead terminal.
      launcher.close();
      const started: Terminal = { client, process: client.get_subprocess()!, window: null, shown: false };
      terminal = started;
      started.process.wait_check_async(null, (process, result) => {
        // A terminal closed by g-os is no longer the current one, and is not a failure.
        if (terminal !== started) return;
        terminal = null;
        try {
          process!.wait_check_finish(result);
        } catch (error) {
          this.fail(error);
        }
      });
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(error: unknown): void {
    console.error('g-os: drop-terminal:', error);
    Main.notify('Terminal', 'Le terminal n’a pas pu démarrer. Il a besoin de gjs et de VTE pour GTK 4 (vte291-gtk4).');
  }

  /** Takes the window the terminal has just opened: out of sight until its first frame, then it slides in. */
  private adopt(window: Meta.Window): void {
    const current = terminal;
    if (!current || current.window || !current.client.owns_window(window)) return;
    current.window = window;
    // Out of the Dock, Alt+Tab and the overview.
    window.hide_from_window_list();
    window.make_above();
    window.connect('unmanaged', () => {
      current.window = null;
    });
    const actor = window.get_compositor_private() as Meta.WindowActor;
    Main.wm.skipNextEffect(actor);
    actor.opacity = 0;
    const drawn = actor.connect('first-frame', () => {
      actor.disconnect(drawn);
      this.show(current, window);
      const offset = this.hiddenOffset(window);
      actor.remove_all_transitions();
      actor.translation_y = offset;
      actor.opacity = 255;
      this.slide(actor, 0);
    });
  }

  private frame(): Rect {
    const monitor = Main.layoutManager.currentMonitor!;
    return dropTerminalFrame(monitor, Main.layoutManager.getWorkAreaForMonitor(monitor.index));
  }

  private show(current: Terminal, window: Meta.Window): void {
    current.shown = true;
    Main.overview.hide();
    const actor = window.get_compositor_private() as Meta.WindowActor;
    const { x, y, width, height } = this.frame();
    if (window.minimized) {
      Main.wm.skipNextEffect(actor);
      window.unminimize();
    }
    window.change_workspace(global.workspace_manager.get_active_workspace());
    window.move_resize_frame(false, x, y, width, height);
    window.activate(global.get_current_time());
    this.slide(actor, 0);
  }

  private hide(current: Terminal, window: Meta.Window): void {
    current.shown = false;
    const actor = window.get_compositor_private() as Meta.WindowActor;
    this.slide(actor, this.hiddenOffset(window), () => {
      Main.wm.skipNextEffect(actor);
      // Mutter only minimizes the windows of the window list.
      window.show_in_window_list();
      window.minimize();
      window.hide_from_window_list();
    });
  }

  /** How far up the window is out of its screen. */
  private hiddenOffset(window: Meta.Window): number {
    const { y, height } = window.get_frame_rect();
    return (Main.layoutManager.monitors[window.get_monitor()]?.y ?? 0) - y - height;
  }

  private slide(actor: Meta.WindowActor, offset: number, onComplete?: () => void): void {
    actor.remove_all_transitions();
    (actor as any).ease({ translation_y: offset, duration: SLIDE_TIME, mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete });
  }
}
