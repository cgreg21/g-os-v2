import {
  Component, cpuUsage, formatBytes, formatDuration, input, signal, type GosWidgetContext, type SystemStats,
} from 'gnome-extension-framework/runtime';
import {SparklineComponent} from './sparkline.component.ts';
import {
  activityText, cpuText, memoryText, monitorTopText, pushHistory,
} from './system-monitor-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface SystemMonitorConfig {
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

/** What the widget shows after a reading. */
export interface MonitorView {
  readonly top: string;
  readonly value: string;
  readonly memory: string;
  readonly activity: string;
  readonly history: readonly number[];
}

const LOADING: MonitorView = {top: 'CPU…', value: 'CPU…', memory: 'RAM…', activity: '', history: []};
const UNAVAILABLE = 'Système indisponible';

@Component({
  selector: 'g-os-system-monitor-widget',
  templateUrl: './widget.component.gtpl',
  imports: [SparklineComponent],
})
export default class SystemMonitorWidgetComponent {
  readonly context = input.required<GosWidgetContext<SystemMonitorConfig>>();
  readonly view = signal<MonitorView>(LOADING);
  private previous: SystemStats | null = null;
  private pending = false;
  private closed = false;

  onInit(): void {
    const {api, config} = this.context();
    api.onCleanup(() => { this.closed = true; });
    api.every(config.interval * 1000, () => this.update());
    this.update();
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isSquareDock(): boolean {
    return this.context().target === 'dock' && this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card system-monitor-widget`;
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
      const current = this.view.get();
      this.view.set({
        top: monitorTopText(cpu, stats.memoryUsed, formatBytes),
        value: cpuText(cpu),
        memory: memoryText(stats.memoryUsed, stats.memoryTotal, formatBytes),
        activity: activityText(stats.load, stats.uptime, formatDuration),
        history: pushHistory(current.history, cpu),
      });
    }).catch(() => {
      if (this.closed) return;
      this.view.set({...this.view.get(), top: UNAVAILABLE, value: UNAVAILABLE});
    }).finally(() => { this.pending = false; });
  }
}
