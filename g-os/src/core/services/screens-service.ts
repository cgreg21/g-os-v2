import { createTaskScheduler } from 'gnome-extension-framework/ui';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';

export interface Screen {
  /** Connector name when GNOME exposes it (`DP-1`), otherwise `monitor-<index>` (same ids as g-os 1). */
  readonly id: string;
  readonly index: number;
  readonly primary: boolean;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly workArea: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly inFullscreen: boolean;
}

export function screenId(monitor: { index: number; connector?: string | null }): string {
  return monitor.connector || `monitor-${monitor.index}`;
}

/**
 * The monitors as a gef signal. Monitor changes can arrive while Mutter is allocating chrome actors, so updates
 * are deferred to the next idle and coalesced: services rebuild their per-screen actors once per change. The Dock gives its
 * place back while the overview is open: this is not a change of the screens, or the desktop would be made again each time.
 */
export class ScreensService implements Service {
  private readonly current = signal<readonly Screen[]>([]);
  private readonly scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  readonly screens: ReadonlySignal<readonly Screen[]> = this.current;

  start(): void {
    this.refresh();
    // The Shell makes its wallpapers again, even for screens that look the same.
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => this.tasks.idle('monitors', () => this.refresh()));
    const areas = () => this.tasks.idle('areas', () => {
      if (!Main.overview.visible) this.refreshChanged();
    });
    this.scope.connect(global.display, 'workareas-changed', areas);
    this.scope.connect(Main.overview, 'hidden', areas);
    this.scope.connect(global.display, 'in-fullscreen-changed', () => this.refreshChanged());
  }

  stop(): void {
    this.tasks.destroy();
    this.scope.dispose();
  }

  private refresh(): void {
    this.current.set(this.read());
  }

  private refreshChanged(): void {
    const screens = this.read();
    if (JSON.stringify(screens) !== JSON.stringify(this.current.get())) this.current.set(screens);
  }

  private read(): Screen[] {
    const layout = Main.layoutManager;
    const primary = layout.primaryIndex;
    return layout.monitors.map((monitor: any) => {
      const area = layout.getWorkAreaForMonitor(monitor.index);
      return {
        id: screenId(monitor), index: monitor.index, primary: monitor.index === primary,
        x: monitor.x, y: monitor.y, width: monitor.width, height: monitor.height,
        workArea: { x: area.x, y: area.y, width: area.width, height: area.height },
        inFullscreen: Boolean(monitor.inFullscreen),
      };
    });
  }
}
