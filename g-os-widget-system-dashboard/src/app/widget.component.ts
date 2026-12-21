import {
  Component, cpuUsage, errorMessage, formatBytes, input, signal, type GosWidgetContext, type SystemStats,
} from 'gnome-extension-framework/runtime';
import {
  cpuLabel, DASHBOARD_LOADING, diskLine, memoryLine, temperatureLine, topbarText,
  type DashboardStats, type DashboardView,
} from './system-dashboard-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface SystemDashboardConfig {
  readonly path: string;
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

@Component({selector: 'g-os-system-dashboard-widget', templateUrl: './widget.component.gtpl'})
export default class SystemDashboardWidgetComponent {
  readonly context = input.required<GosWidgetContext<SystemDashboardConfig>>();
  readonly view = signal<DashboardView>(DASHBOARD_LOADING);
  private previous: SystemStats | null = null;
  private systemPending = false;
  private diskPending = false;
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
    return `${frame} card system-dashboard-widget`;
  }

  /** Reads the system, and the disk on the desktop only. */
  update(): void {
    this.updateSystem();
    if (this.isDesktop()) this.updateDisk();
  }

  private updateSystem(): void {
    if (this.closed || this.systemPending) return;
    this.systemPending = true;
    this.context().api.systemStats().then((raw) => {
      if (this.closed) return;
      const stats = raw as unknown as DashboardStats & SystemStats;
      const cpu = cpuUsage(this.previous, stats);
      this.previous = stats;
      this.view.set({
        ...this.view.get(),
        top: topbarText(cpu, stats, formatBytes),
        value: cpuLabel(cpu),
        memory: memoryLine(stats, formatBytes),
        temperature: temperatureLine(stats),
      });
    }).catch((error: unknown) => {
      if (this.closed) return;
      this.previous = null;
      this.view.set({
        ...this.view.get(),
        top: 'Système indisponible',
        value: `Système indisponible : ${errorMessage(error)}`,
        memory: 'Mémoire indisponible',
        temperature: 'Températures indisponibles',
      });
    }).finally(() => { this.systemPending = false; });
  }

  private updateDisk(): void {
    if (this.closed || this.diskPending) return;
    this.diskPending = true;
    const {api, config} = this.context();
    api.diskStats(config.path).then((stats) => {
      if (this.closed) return;
      const total = Number(stats.total);
      if (!(total > 0)) throw new Error('Capacité indisponible');
      this.view.set({...this.view.get(), disk: diskLine(Number(stats.free), total, formatBytes)});
    }).catch((error: unknown) => {
      if (this.closed) return;
      this.view.set({...this.view.get(), disk: `Stockage indisponible : ${errorMessage(error)}`});
    }).finally(() => { this.diskPending = false; });
  }
}
