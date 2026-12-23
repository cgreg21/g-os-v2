import {
  Component, cpuUsage, effect, formatBytes, GosUtilityWidget, input, signal, type GosWidgetContext, type SystemStats,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import { GaugeComponent, type Ring } from './gauge.component.ts';
import {
  dashboardCompact, dashboardSizes, diskGauge, emptyGauge, memoryGauge, processorGauge, temperature, withValue,
  type DashboardSizes, type DashboardStats,
} from './system-dashboard-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface SystemDashboardConfig {
  readonly path: string;
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

/** The charts of g-os. */
interface Charts {
  progressRing(size: number): Ring;
  sparkline(width: number, height: number): { readonly actor: unknown; setValues(values: readonly number[]): void };
}

/** Milliseconds between the first two readings. */
const FIRST_LOAD_DELAY = 1000;
/** A cell of the desktop grid, in pixels, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const DEFAULT_COLUMNS = 10;
const DEFAULT_ROWS = 7;
/** A menu of the bar or of the Dock, in pixels. */
const PANEL_WIDTH = 288;

@Component({ selector: 'g-os-system-dashboard-widget', templateUrl: './widget.component.gtpl', imports: [GaugeComponent] })
export default class SystemDashboardWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'system-dashboard-widget';
  readonly context = input.required<GosWidgetContext<SystemDashboardConfig>>();
  readonly processor = signal(emptyGauge('Processeur'));
  readonly memory = signal(emptyGauge('Mémoire'));
  readonly disk = signal(emptyGauge('Disque'));
  readonly heat = signal(temperature([]));
  cpuIcon: unknown = null;
  /** The last loads of the processor. */
  private readonly loads = signal<readonly number[]>([]);
  private previous: SystemStats | null = null;
  private systemPending = false;
  private diskPending = false;
  private closed = false;

  readonly createRing = (): Ring => this.charts().progressRing(this.sizes().ring);
  readonly refs = {
    curve: (host: { add_child(child: unknown): void }) => {
      const { curveWidth, curveHeight } = this.sizes();
      if (curveHeight === 0) return;
      const curve = this.charts().sparkline(curveWidth, curveHeight);
      host.add_child(curve.actor);
      effect(() => curve.setValues(this.loads.get()));
    },
  };

  onInit(): void {
    const { api, config } = this.context();
    api.onCleanup(() => { this.closed = true; });
    api.every(config.interval * 1000, () => this.update());
    this.update();
    // The processor load is the difference between two readings: take the second one at once, not after an interval.
    const second = setTimeout(() => this.updateSystem(), FIRST_LOAD_DELAY);
    api.onCleanup(() => clearTimeout(second));
    // The icon themes rarely have these two icons: the widget brings its own.
    this.cpuIcon = api.fileIcon(api.asset('assets/cpu-symbolic.svg'));
    const icons = { cpu: this.cpuIcon, ram: api.fileIcon(api.asset('assets/ram-symbolic.svg')) };
    const { compact, compactFormat } = api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(dashboardCompact(this.processor.get(), this.memory.get(), this.disk.get(), icons, compactFormat)));
  }

  sizes(): DashboardSizes {
    const { instance, raw } = this.context();
    const cells = (side: 'columns' | 'rows', usual: number) => (Number(instance[side]) || usual) * CELL;
    return (raw as { panel?: boolean }).panel ? dashboardSizes(PANEL_WIDTH, DEFAULT_ROWS * CELL)
      : dashboardSizes(cells('columns', DEFAULT_COLUMNS), cells('rows', DEFAULT_ROWS));
  }

  /** Reads the system, and the disk where it is shown. */
  update(): void {
    this.updateSystem();
    if (!this.isTopbar() && !this.isSquareDock()) this.updateDisk();
  }

  private charts(): Charts {
    return this.context().api as unknown as Charts;
  }

  private updateSystem(): void {
    if (this.closed || this.systemPending) return;
    this.systemPending = true;
    this.context().api.systemStats().then((raw) => {
      if (this.closed) return;
      const stats = raw as unknown as DashboardStats & SystemStats;
      const cpu = cpuUsage(this.previous, stats);
      this.previous = stats;
      this.processor.set(processorGauge(cpu, stats));
      this.memory.set(memoryGauge(stats, formatBytes));
      this.heat.set(temperature(stats.temperatures));
      this.loads.set(withValue(this.loads.get(), cpu));
    }).catch(() => {
      if (this.closed) return;
      this.previous = null;
      this.processor.set(emptyGauge('Processeur', '—'));
      this.memory.set(emptyGauge('Mémoire', '—'));
      this.heat.set(temperature([]));
    }).finally(() => { this.systemPending = false; });
  }

  private updateDisk(): void {
    if (this.closed || this.diskPending) return;
    this.diskPending = true;
    const { api, config } = this.context();
    api.diskStats(config.path).then((stats) => {
      if (this.closed) return;
      const total = Number(stats.total);
      this.disk.set(total > 0 ? diskGauge(Number(stats.free), total, formatBytes) : emptyGauge('Disque', '—'));
    }).catch(() => {
      if (!this.closed) this.disk.set(emptyGauge('Disque', '—'));
    }).finally(() => { this.diskPending = false; });
  }
}
