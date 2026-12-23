import type Meta from 'gi://Meta';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { zoneOf } from '../../tiling/services/window-tiles.ts';

/** Window changes that can make a window press the top bar: its maximized state, its place, its visibility. */
const WINDOW_SIGNALS = ['notify::maximized-vertically', 'notify::minimized', 'notify::fullscreen', 'workspace-changed',
  'position-changed', 'size-changed'] as const;

/**
 * Reports the monitors where a window is maximized, or in a zone at the top, on the active workspace. A floating top
 * bar lies flush with the edge of those monitors, so that the window does not float under it.
 */
export class PanelEdgeWatcher implements Service {
  private readonly scope = new ResourceScope();
  private readonly tracked = new Map<Meta.Window, ResourceScope>();

  constructor(private readonly onChange: (pressed: ReadonlySet<number>) => void) {}

  start(): void {
    this.scope.connect(global.display, 'window-created', (_display, window) => this.track(window as Meta.Window));
    this.scope.connect(global.workspace_manager, 'active-workspace-changed', () => this.notify());
    // A maximized window sent to another screen stays maximized all along.
    this.scope.connect(global.display, 'window-entered-monitor', () => this.notify());
    for (const actor of global.get_window_actors()) this.track(actor.meta_window);
    this.scope.add(() => {
      for (const cleanup of this.tracked.values()) cleanup.dispose();
      this.tracked.clear();
    });
  }

  stop(): void {
    this.scope.dispose();
  }

  private track(window: Meta.Window | null): void {
    if (!window || this.tracked.has(window)) return;
    const cleanup = new ResourceScope();
    for (const signal of WINDOW_SIGNALS) cleanup.connect(window, signal, () => this.notify());
    cleanup.connect(window, 'unmanaged', () => this.untrack(window));
    this.tracked.set(window, cleanup);
    this.notify();
  }

  private untrack(window: Meta.Window): void {
    const cleanup = this.tracked.get(window);
    if (!cleanup) return;
    this.tracked.delete(window);
    cleanup.dispose();
    this.notify();
  }

  private pressed(): Set<number> {
    const monitors = new Set<number>();
    const workspace = global.workspace_manager.get_active_workspace();
    for (const window of this.tracked.keys()) {
      if (window.minimized || window.fullscreen || (!window.maximized_vertically && zoneOf(window)?.y !== 0)) continue;
      if (!window.showing_on_its_workspace() || !window.located_on_workspace(workspace)) continue;
      monitors.add(window.get_monitor());
    }
    return monitors;
  }

  private notify(): void {
    this.onChange(this.pressed());
  }
}
