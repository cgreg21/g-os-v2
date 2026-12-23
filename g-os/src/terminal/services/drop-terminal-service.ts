import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import type { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { terminalTheme } from '../../common/models/terminal-themes.ts';
import { barInset, dropTerminalFrame, type Rect } from '../models/drop-terminal.ts';

const ENABLED = 'drop-terminal-enabled';
const BINDING = 'drop-terminal';
const AUTOHIDE = 'drop-terminal-autohide';
const THEME = 'drop-terminal-theme';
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
  /** What watches for a click elsewhere, only while the terminal is on screen. */
  private away = new ResourceScope();

  constructor(private readonly extension: Extension, private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED], () => this.sync(), this.scope);
    this.settings.watch([AUTOHIDE], () => this.watchAway(), this.scope);
    this.settings.watch([THEME], () => {
      if (terminal) this.sendLook(terminal);
    }, this.scope);
    this.scope.connect(global.display, 'window-created', (_display: unknown, window: unknown) => {
      this.adopt(window as Meta.Window);
    });
    this.sync();
    this.watchAway();
  }

  stop(): void {
    this.scope.dispose();
    this.away.dispose();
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
    this.away.dispose();
  }

  private toggle(): void {
    if (!terminal) this.launch();
    else if (!terminal.window) return; // Still starting.
    else if (terminal.shown && !Main.overview.visible) this.hide(terminal, terminal.window);
    else this.show(terminal, terminal.window);
  }

  private launch(): void {
    const { width, height } = this.placement().frame;
    const launcher = new Gio.SubprocessLauncher({ flags: Gio.SubprocessFlags.STDIN_PIPE });
    launcher.set_cwd(GLib.get_home_dir());
    try {
      const client = Meta.WaylandClient.new_subprocess(global.context, launcher,
        ['gjs', '-m', `${this.extension.path}/terminal/drop-terminal.js`, `${width}`, `${height}`]);
      // The launcher holds the terminal's end of the connection: open, it would keep the window of a dead terminal.
      launcher.close();
      const started: Terminal = { client, process: client.get_subprocess()!, window: null, shown: false };
      terminal = started;
      this.sendLook(started);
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
    window.connect('unmanaged', () => {
      current.window = null;
      current.shown = false;
      this.away.dispose();
    });
    const actor = window.get_compositor_private() as Meta.WindowActor;
    Main.wm.skipNextEffect(actor);
    actor.opacity = 0;
    const drawn = actor.connect('first-frame', () => {
      actor.disconnect(drawn);
      window.make_above();
      this.show(current, window);
      const offset = this.hiddenOffset(window);
      actor.remove_all_transitions();
      actor.translation_y = offset;
      actor.opacity = 255;
      this.slide(actor, 0);
    });
  }

  private placement(): { frame: Rect; inset: number } {
    const monitor = Main.layoutManager.currentMonitor!;
    const workArea = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
    return { frame: dropTerminalFrame(monitor, workArea), inset: barInset(monitor, workArea) };
  }

  /** Tells the terminal, in one line of JSON on its input, the height to leave free under the bar and its colours. */
  private sendLook(current: Terminal): void {
    const look = { inset: this.placement().inset, theme: terminalTheme(this.settings.string(THEME)) };
    current.process.get_stdin_pipe()!.write_all(new TextEncoder().encode(`${JSON.stringify(look)}\n`), null);
  }

  private show(current: Terminal, window: Meta.Window): void {
    current.shown = true;
    Main.overview.hide();
    const actor = window.get_compositor_private() as Meta.WindowActor;
    const { x, y, width, height } = this.placement().frame;
    this.sendLook(current);
    if (window.minimized) {
      Main.wm.skipNextEffect(actor);
      window.unminimize();
    }
    window.change_workspace(global.workspace_manager.get_active_workspace());
    // As a user's move: mutter would push any other one below the bar.
    window.move_resize_frame(true, x, y, width, height);
    window.activate(global.get_current_time());
    this.slide(actor, 0);
    this.watchAway();
  }

  /**
   * With the option on, puts the terminal away when the user turns to something else. A click on another window moves
   * the focus; a click on the desktop, the bar or the Dock does not, but reaches the stage.
   */
  private watchAway(): void {
    this.away.dispose();
    this.away = new ResourceScope();
    if (!terminal?.shown || !this.settings.bool(AUTOHIDE)) return;
    this.away.connect(global.display, 'notify::focus-window', () => {
      const focus = global.display.focus_window;
      if (focus && focus !== terminal?.window) this.putAway();
    });
    // A filter comes before every actor: the desktop icons keep the presses they use for their selection.
    const filter = Clutter.Event.add_filter(global.stage, (event, target) => {
      const type = event.type();
      if (type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN) {
        // The bar is over the terminal: what matters is what was pressed, not where.
        const actor = terminal?.window?.get_compositor_private() as Meta.WindowActor | null | undefined;
        // A press in a dialog or in the clipboard history is not a turn to something else.
        if (!actor?.contains(target) && Main.modalCount === 0) this.putAway();
      }
      return Clutter.EVENT_PROPAGATE;
    });
    this.away.add(() => Clutter.Event.remove_filter(filter));
  }

  private putAway(): void {
    if (terminal?.window && terminal.shown) this.hide(terminal, terminal.window);
  }

  private hide(current: Terminal, window: Meta.Window): void {
    current.shown = false;
    this.away.dispose();
    const actor = window.get_compositor_private() as Meta.WindowActor;
    this.slide(actor, this.hiddenOffset(window), () => {
      Main.wm.skipNextEffect(actor);
      // Mutter only minimizes the windows of the window list.
      window.show_in_window_list();
      window.minimize();
      window.hide_from_window_list();
    });
  }

  /** How far up the window is out of its screen, with its shadow. */
  private hiddenOffset(window: Meta.Window): number {
    const { y, height } = window.get_buffer_rect();
    return (Main.layoutManager.monitors[window.get_monitor()]?.y ?? 0) - y - height;
  }

  private slide(actor: Meta.WindowActor, offset: number, onComplete?: () => void): void {
    actor.remove_all_transitions();
    (actor as any).ease({ translation_y: offset, duration: SLIDE_TIME, mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete });
  }
}
