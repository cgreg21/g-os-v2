import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { HANDY_APP, HANDY_AUTOHIDE, HANDY_WINDOW } from '../../common/models/handy-window.ts';
import { onTurnedAway } from '../../common/services/turned-away.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { appOf } from '../../core/services/window-app.ts';

/** How long the application may take to open its window. */
const PATIENCE = 30_000;

interface Handy {
  readonly window: Meta.Window;
  /** Whether it was put above the others here, and not by the user. */
  readonly raised: boolean;
}

/** Outside the service: locking the screen stops the extension, and the window is still there after it. */
let kept: Handy | null = null;

const isUsable = (window: Meta.Window): boolean => window.window_type === Meta.WindowType.NORMAL && window.can_minimize()
  && !window.skip_taskbar && !window.get_transient_for();

/** To the middle of another screen: mutter would leave it in a corner of a smaller one. */
function toMonitor(window: Meta.Window, monitor: number): void {
  window.move_to_monitor(monitor);
  if (window.is_maximized() || window.fullscreen) return;
  const area = Main.layoutManager.getWorkAreaForMonitor(monitor);
  const { width, height } = window.get_frame_rect();
  window.move_frame(true, area.x + Math.max(0, Math.round((area.width - width) / 2)), area.y + Math.max(0, Math.round((area.height - height) / 2)));
}

/** Brings the window of a chosen application over the others, wherever the user is, and puts it away with the same shortcut. */
export class HandyWindowService implements Service {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  /** What follows the window while it is out. */
  private following = new ResourceScope();
  private away = new ResourceScope();
  private out: Handy | null = null;
  /** The last window brought: the application may have others. */
  private last: Meta.Window | null = null;
  /** The application whose first window is on its way. */
  private awaited = '';

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const { settings, scope } = this;
    settings.watch([HANDY_APP], () => {
      this.awaited = '';
      this.last = null;
      this.release();
    }, scope);
    settings.watch([HANDY_AUTOHIDE], () => this.watchAway(), scope);
    scope.connect(global.window_manager, 'map', (_manager: unknown, actor: unknown) => {
      const window = (actor as Meta.WindowActor).meta_window;
      if (!window || !this.awaited || !isUsable(window) || appOf(window) !== this.awaited) return;
      // The services that put windows in their place ask who is awaited during this signal.
      this.tasks.idle('arrived', () => {
        this.awaited = '';
        if (window.get_compositor_private()) this.bring(window);
      });
    });
    Main.wm.addKeybinding(HANDY_WINDOW, settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
      Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW, () => this.toggle());
    scope.add(() => Main.wm.removeKeybinding(HANDY_WINDOW));
    const back = kept;
    kept = null;
    if (back?.window.get_compositor_private() && !back.window.minimized) this.follow(back);
  }

  stop(): void {
    this.scope.dispose();
    this.tasks.destroy();
    this.awaited = '';
    if (Main.sessionMode.currentMode === 'unlock-dialog') {
      kept = this.out;
      this.unfollow();
    } else this.release();
  }

  /** Whether the first window of an application is to be shown where the user is. */
  awaits(app: string): boolean {
    return app === this.awaited;
  }

  private toggle(): void {
    const id = this.settings.string(HANDY_APP);
    const app = id ? Shell.AppSystem.get_default().lookup_app(id) : null;
    if (!app) {
      Main.notify('Fenêtre sous la main', id ? 'L’application choisie n’est plus installée.' : 'Choisissez d’abord une application dans Préférences › Outils.');
      return;
    }
    const windows = app.get_windows().filter(isUsable);
    const window = windows.find((one) => one === this.last) ?? windows[0];
    if (!window) this.launch(app);
    else if (window === this.out?.window && !Main.overview.visible && window.located_on_workspace(global.workspace_manager.get_active_workspace())) window.minimize();
    else this.bring(window);
  }

  private launch(app: Shell.App): void {
    if (this.awaited) return;
    this.awaited = app.get_id();
    this.tasks.timeout('patience', PATIENCE, () => { this.awaited = ''; });
    Main.overview.hide();
    app.activate();
  }

  private bring(window: Meta.Window): void {
    const raised = window === this.out?.window ? this.out.raised : !window.is_above();
    this.release();
    const workspace = global.workspace_manager.get_active_workspace();
    if (!window.located_on_workspace(workspace)) window.change_workspace(workspace);
    const monitor = Main.layoutManager.currentMonitor!.index;
    if (window.get_monitor() !== monitor) toMonitor(window, monitor);
    if (raised) window.make_above();
    Main.activateWindow(window);
    this.follow({ window, raised });
  }

  private follow(handy: Handy): void {
    this.out = handy;
    this.last = handy.window;
    this.following = new ResourceScope();
    // Whatever puts it away, it is an ordinary window again.
    this.following.connect(handy.window, 'notify::minimized', () => handy.window.minimized && this.release());
    this.following.connect(handy.window, 'unmanaging', () => {
      this.last = null;
      this.unfollow();
    });
    this.watchAway();
  }

  private unfollow(): void {
    this.following.dispose();
    this.away.dispose();
    this.out = null;
  }

  /** Leaves the window where it is, no longer above the others. */
  private release(): void {
    const { out } = this;
    this.unfollow();
    if (out?.raised) out.window.unmake_above();
  }

  private watchAway(): void {
    this.away.dispose();
    this.away = new ResourceScope();
    const { out } = this;
    if (out && this.settings.bool(HANDY_AUTOHIDE)) onTurnedAway(this.away, out.window, () => out.window.minimize());
  }
}
