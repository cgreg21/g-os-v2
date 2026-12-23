import GLib from 'gi://GLib';
import {
  Component, effect, fitOnResize, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  curves, formatRate, networkCompact, networkSizes, OFFLINE, ratesBetween, textStyle, withRates, type NetworkConfig, type NetworkSizes, type Rates,
} from './network-format.ts';
import { readTrafficCounters, type TrafficCounters } from './traffic-counters.ts';

/** The curve of g-os. */
interface Charts {
  sparkline(width: number, height: number): { readonly actor: unknown; setValues(values: readonly number[]): void };
}
interface Host { add_child(child: unknown): void }

/** A cell of the desktop grid, in pixels, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const DEFAULT_COLUMNS = 8;
const DEFAULT_ROWS = 5;
/** The menu of the Dock, in pixels. */
const PANEL_WIDTH = 288;

@Component({ selector: 'g-os-network-widget', templateUrl: './widget.component.gtpl' })
export default class NetworkWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'g-os-network';
  readonly context = input.required<GosWidgetContext<NetworkConfig>>();
  readonly down = signal('…');
  readonly up = signal('');
  /** Factor applied to the font sizes, so that the text follows the widget size. */
  readonly scale = signal(1);
  private readonly history = signal<readonly Rates[]>([]);
  private shrinkToFit: (() => void) | null = null;
  private previous: TrafficCounters | null = null;
  private previousTime = 0;

  readonly refs = {
    down: (host: Host) => this.addCurve(host, 'down'),
    up: (host: Host) => this.addCurve(host, 'up'),
  };

  onInit(): void {
    const { api, config } = this.context();
    // Sampled on the configured interval; the rate is the difference between two samples.
    api.every(Math.max(1, config.interval) * 1000, () => this.sample());
    this.sample();
    const { compact, compactFormat, setEmpty } = api as unknown as CompactApi;
    effect(() => setEmpty(this.history.get().length === 0));
    if (compactFormat) effect(() => compact(networkCompact(this.history.get().at(-1) ?? null, this.down.get(), config.color, compactFormat)));
  }

  /**
   * Called by widget.ts with the root actor: the text is refitted whenever the widget is resized.
   * The signal connections are disconnected by g-os when the widget is destroyed.
   */
  bindSize(root: object): void {
    if (this.isDesktop()) this.shrinkToFit = fitOnResize(this.context().api, root, this.scale);
  }

  /** The desktop card has its own margins, smaller than the ones of the other widgets. */
  override rootClass(): string {
    return this.sizes() ? 'g-os-network g-os-network-card' : 'g-os-network';
  }

  showUpload(): boolean {
    return this.context().config['show-upload'];
  }

  sizes(): NetworkSizes | null {
    if (!this.isDesktop()) return null;
    const { config, instance, raw } = this.context();
    const cells = (side: 'columns' | 'rows', usual: number) => (Number(instance[side]) || usual) * CELL;
    const [width, height] = (raw as { panel?: boolean }).panel ? [PANEL_WIDTH, DEFAULT_ROWS * CELL]
      : [cells('columns', DEFAULT_COLUMNS), cells('rows', DEFAULT_ROWS)];
    return networkSizes(width, height, this.showUpload() ? 2 : 1, config['rate-size']);
  }

  columnWidth(): number {
    return this.sizes()?.column ?? 0;
  }

  rateStyle(): string {
    const { config } = this.context();
    return textStyle((this.sizes()?.text ?? config['rate-size']) * this.scale.get(), config.color, true);
  }

  colorStyle(): string {
    return `color: ${this.context().config.color};`;
  }

  private addCurve(host: Host, direction: keyof Rates): void {
    const { column, curve: height } = this.sizes()!;
    const curve = (this.context().api as unknown as Charts).sparkline(column, height);
    host.add_child(curve.actor);
    effect(() => curve.setValues(curves(this.history.get())[direction]));
  }

  private sample(): void {
    const now = GLib.get_monotonic_time() / 1e6;
    const counters = readTrafficCounters(GLib);
    const rates = counters && ratesBetween(this.previous, counters, now - this.previousTime);
    this.previous = counters;
    this.previousTime = now;
    if (rates) {
      this.down.set(`↓ ${formatRate(rates.down)}`);
      this.up.set(`↑ ${formatRate(rates.up)}`);
      this.history.set(withRates(this.history.get(), rates));
    } else {
      // Offline, or the first sample of a connection: no rate yet.
      this.down.set(counters ? '…' : OFFLINE);
      this.up.set('');
      this.history.set([]);
    }
    this.shrinkToFit?.();
  }
}
