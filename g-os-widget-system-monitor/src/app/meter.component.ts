import { Component, input } from 'gnome-extension-framework/runtime';
import { levelHeight, type MonitorSizes } from './monitor-layout.ts';

/** An icon and a vertical bar filled from the bottom, up to a level from 0 to 100. */
@Component({ selector: 'g-os-monitor-meter', templateUrl: './meter.component.gtpl' })
export class MeterComponent {
  readonly icon = input<unknown>(null);
  readonly level = input(0);
  readonly sizes = input.required<MonitorSizes>();
  /** The icon is under the bar, instead of before it. */
  readonly stacked = input(false);

  filled(): number {
    return levelHeight(this.level(), this.sizes().barHeight);
  }
}
