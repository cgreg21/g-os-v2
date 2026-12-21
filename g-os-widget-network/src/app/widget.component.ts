import GLib from 'gi://GLib';
import { Component, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import { fitScale, formatRate, ratesBetween, textStyle, type NetworkConfig } from './network-format.ts';
import { readTrafficCounters, type TrafficCounters } from './traffic-counters.ts';

/** The parts of the root St actor used to measure the widget. */
interface SizedActor {
  get_width(): number;
  get_height(): number;
  get_preferred_width(forHeight: number): number[];
  get_preferred_height(forWidth: number): number[];
}

@Component({ selector: 'g-os-network-widget', templateUrl: './widget.component.gtpl' })
export default class NetworkWidgetComponent {
  readonly context = input.required<GosWidgetContext<NetworkConfig>>();
  readonly down = signal('…');
  readonly up = signal('…');
  /** Factor applied to the configured font sizes, so the text follows the widget size. */
  readonly scale = signal(1);
  private actor: SizedActor | null = null;
  private previous: TrafficCounters | null = null;
  private previousTime = 0;

  onInit(): void {
    const { api, config } = this.context();
    const sample = () => {
      const now = GLib.get_monotonic_time() / 1e6;
      const counters = readTrafficCounters(GLib);
      if (!counters) {
        this.previous = null;
        this.down.set('Hors ligne');
        this.up.set('');
        return;
      }
      const rates = ratesBetween(this.previous, counters, now - this.previousTime);
      this.previous = counters;
      this.previousTime = now;
      if (!rates) {
        // First sample, or a reset: no rate yet.
        this.down.set('…');
        this.up.set('');
        return;
      }
      this.down.set(`↓ ${formatRate(rates.down)}`);
      // The top bar always shows both directions, on one line.
      this.up.set(config['show-upload'] || this.context().target === 'topbar' ? `↑ ${formatRate(rates.up)}` : '');
    };
    // Sampled on the configured interval; the rate is the difference between two samples.
    api.every(Math.max(1, config.interval) * 1000, sample);
    sample();
  }

  /**
   * Called by widget.ts with the root actor: the text is refitted whenever the widget is resized.
   * The signal connections are disconnected by g-os when the widget is destroyed.
   */
  bindSize(root: object): void {
    // gef passes its St actor, whose measuring methods match SizedActor.
    const actor = root as SizedActor;
    this.actor = actor;
    const { api } = this.context();
    api.connect(actor, 'notify::width', () => this.fit());
    api.connect(actor, 'notify::height', () => this.fit());
    this.fit();
  }

  private fit(): void {
    const actor = this.actor;
    if (!actor) return;
    const [, naturalWidth] = actor.get_preferred_width(-1);
    const [, naturalHeight] = actor.get_preferred_height(-1);
    const current = this.scale.get();
    const next = fitScale(
      { width: naturalWidth, height: naturalHeight },
      { width: actor.get_width(), height: actor.get_height() },
      current,
    );
    // Ignore sub-percent changes so resizing does not cause a redraw loop.
    if (next !== null && Math.abs(next - current) > 0.01) this.scale.set(next);
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  showUpload(): boolean {
    return this.context().target === 'desktop' && this.context().config['show-upload'];
  }

  rateStyle(): string {
    const config = this.context().config;
    if (this.context().target === 'topbar') return textStyle(13, config.color, true);
    return textStyle(config['rate-size'] * this.scale.get(), config.color, true);
  }
}
