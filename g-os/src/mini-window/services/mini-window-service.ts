import Meta from 'gi://Meta';
import Mtk from 'gi://Mtk';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { isFirefoxPipWindow } from '../../core/models/pip-window.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { clampSize, cornerPosition, nearestCorner } from '../models/mini-window.ts';
import { MiniWindowView } from './mini-window-view.ts';

const BINDING = 'mini-window';
const CORNER = 'mini-window-corner';
const SIZE = 'mini-window-size';
/** How far the Dock and the top bar float from the edges: they stand that much inside the free area of the screen. */
const FLOATS = ['dock-edge-margin', 'panel-edge-margin'];
const GAP = 12;
/** What one step of the wheel adds to the size. */
const STEP = 32;

/** Outside the service: locking the screen stops the extension, and the view comes back with it. */
let kept: { readonly window: Meta.Window; readonly monitor: number } | null = null;

/** The window has to come back from being minimized, which a dialog or the drop-down terminal does not. */
const canShrink = (window: Meta.Window | null): window is Meta.Window =>
  window !== null && window.can_minimize() && !window.minimized && !window.skip_taskbar && !isFirefoxPipWindow(window.wm_class, window.title);

/** Minimizes a window, and shows it small and live in a corner: a click brings it back. */
export class MiniWindowService implements Service {
  private readonly scope = new ResourceScope();
  /** What follows the window shown small. */
  private following = new ResourceScope();
  private view: MiniWindowView | null = null;
  /** A view on its way back to its window. */
  private leaving: MiniWindowView | null = null;
  private monitor = 0;

  constructor(private readonly settings: SettingsService) {}

  get active(): boolean {
    return this.view !== null;
  }

  start(): void {
    const { settings, scope } = this;
    settings.watch([CORNER, SIZE, ...FLOATS], () => this.place(), scope);
    scope.connect(global.display, 'workareas-changed', () => this.place());
    // The overview shows the window itself.
    scope.connect(Main.overview, 'showing', () => this.view?.setShown(false));
    scope.connect(Main.overview, 'hidden', () => this.view?.setShown(true));
    Main.wm.addKeybinding(BINDING, settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.NORMAL, () => this.toggle());
    scope.add(() => Main.wm.removeKeybinding(BINDING));
    const back = kept;
    kept = null;
    if (back?.window.minimized && back.window.get_compositor_private()) this.show(back.window, back.monitor);
  }

  stop(): void {
    this.scope.dispose();
    this.endLeaving();
    const { view, monitor } = this;
    this.remove();
    if (!view) return;
    if (Main.sessionMode.currentMode === 'unlock-dialog') kept = { window: view.window, monitor };
    else view.window.unminimize();
  }

  /** Shows the window in use small, or goes back to the one that is. */
  toggle(): void {
    if (this.view) this.back();
    else {
      const window = this.candidate();
      if (window) this.shrink(window);
    }
  }

  /** The window with the keyboard, or the last one that had it. */
  candidate(): Meta.Window | null {
    const { focus_window: focused } = global.display;
    if (canShrink(focused)) return focused;
    return global.display.get_tab_list(Meta.TabList.NORMAL, global.workspace_manager.get_active_workspace()).find(canShrink) ?? null;
  }

  private shrink(window: Meta.Window): void {
    this.endLeaving();
    this.show(window, window.get_monitor());
    this.view!.flyIn();
    Main.wm.skipNextEffect(window.get_compositor_private() as Meta.WindowActor);
    window.minimize();
    // From now on, whatever shows the window again takes the view away.
    this.following.connect(window, 'notify::minimized', () => this.remove(true));
  }

  private show(window: Meta.Window, monitor: number): void {
    const { settings } = this;
    this.monitor = monitor;
    this.view = new MiniWindowView(window, {
      back: () => this.back(),
      close: () => this.remove(true),
      dropped: (view) => {
        this.monitor = global.display.get_monitor_index_for_rect(new Mtk.Rectangle(view));
        settings.setInt(CORNER, nearestCorner(this.area(), view));
        this.place();
        this.view?.glideFrom(view);
      },
      resized: (steps) => settings.setInt(SIZE, clampSize(settings.int(SIZE) + steps * STEP)),
    });
    this.following = new ResourceScope();
    this.following.connect(window, 'unmanaging', () => this.remove());
    this.following.connect(window, 'size-changed', () => this.place());
    this.place();
    if (Main.overview.visible) this.view.setShown(false);
  }

  private area() {
    // The screen of the view may be gone.
    const monitor = Main.layoutManager.monitors[this.monitor] ? this.monitor : Main.layoutManager.primaryIndex;
    return Main.layoutManager.getWorkAreaForMonitor(monitor);
  }

  private place(): void {
    const { settings } = this;
    const margin = GAP + Math.max(...FLOATS.map((key) => settings.int(key)));
    this.view?.place(settings.int(SIZE), (size) => cornerPosition(settings.int(CORNER), this.area(), size, margin));
  }

  private back(): void {
    const { view } = this;
    if (!view) return;
    const { window } = view;
    // On another workspace, GNOME slides to it: the view has nowhere to fly to.
    if (!window.located_on_workspace(global.workspace_manager.get_active_workspace()) || Main.overview.visible) {
      this.remove(true);
      Main.activateWindow(window);
      return;
    }
    this.following.dispose();
    this.view = null;
    this.leaving = view;
    this.following = new ResourceScope();
    this.following.connect(window, 'unmanaging', () => this.endLeaving());
    view.flyOut(() => {
      Main.wm.skipNextEffect(window.get_compositor_private() as Meta.WindowActor);
      Main.activateWindow(window);
      this.endLeaving();
    });
  }

  private endLeaving(): void {
    if (!this.leaving) return;
    this.following.dispose();
    this.leaving.destroy();
    this.leaving = null;
  }

  private remove(fade = false): void {
    if (!this.view) return;
    this.following.dispose();
    this.view.destroy(fade);
    this.view = null;
  }
}
