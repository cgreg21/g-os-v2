import {
  Component, cpuUsage, fitOnResize, GosUtilityWidget, input, signal, type GosWidgetContext, type SystemStats,
} from 'gnome-extension-framework/runtime';
import { MeterComponent } from './meter.component.ts';
import { dockScale, memoryUsage, monitorSizes, type MonitorSizes, type MonitorSurface } from './monitor-layout.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface SystemMonitorConfig {
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

/** Two vertical bars in the accent colour of the system: the processor and the memory in use, each with its icon. */
@Component({ selector: 'g-os-system-monitor-widget', templateUrl: './widget.component.gtpl', imports: [MeterComponent] })
export default class SystemMonitorWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'system-monitor-widget';
  readonly context = input.required<GosWidgetContext<SystemMonitorConfig>>();
  /** The levels, from 0 to 100. Both are empty until the first reading, and when the system cannot be read. */
  readonly levels = signal({ cpu: 0, ram: 0 });
  /** Factor applied to the sizes on the desktop, so the bars follow the size of the widget. */
  readonly scale = signal(1);
  cpuIcon: unknown = null;
  ramIcon: unknown = null;
  private previous: SystemStats | null = null;
  private pending = false;
  private closed = false;

  onInit(): void {
    const { api, config } = this.context();
    // The icon themes rarely have these two icons: the widget brings its own.
    this.cpuIcon = api.fileIcon(api.asset('assets/cpu-symbolic.svg'));
    this.ramIcon = api.fileIcon(api.asset('assets/ram-symbolic.svg'));
    api.onCleanup(() => { this.closed = true; });
    api.every(config.interval * 1000, () => this.update());
    this.update();
  }

  /** Called by widget.ts with the root actor. The Dock and the top bar fit what they are given themselves. */
  bindSize(root: object): void {
    if (this.isDesktop()) fitOnResize(this.context().api, root, this.scale);
  }

  sizes(): MonitorSizes {
    return monitorSizes(this.surface(), this.isDock() ? dockScale(this.iconSize()) : this.scale.get());
  }

  /** The icon is under its bar, or before it where the room is wide and low. */
  isStacked(): boolean {
    return this.isDesktop() || this.isSquareDock();
  }

  private surface(): MonitorSurface {
    return this.isSquareDock() ? 'tile' : this.context().target;
  }

  /** Reads the system again; a reading still in progress is not repeated. */
  update(): void {
    if (this.pending || this.closed) return;
    this.pending = true;
    this.context().api.systemStats().then((raw) => {
      if (this.closed) return;
      const stats = raw as unknown as SystemStats;
      const cpu = cpuUsage(this.previous, stats) ?? 0;
      this.previous = stats;
      this.levels.set({ cpu, ram: memoryUsage(stats.memoryUsed, stats.memoryTotal) });
    }).catch(() => {
      if (!this.closed) this.levels.set({ cpu: 0, ram: 0 });
    }).finally(() => { this.pending = false; });
  }
}
