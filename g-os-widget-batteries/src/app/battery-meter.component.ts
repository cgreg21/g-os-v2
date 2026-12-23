import { Component, input } from 'gnome-extension-framework/runtime';
import { levelHeight, sizeStyle, type MeterSizes } from './meter-layout.ts';

/** The icon of a device and a vertical bar filled from the bottom, up to its level from 0 to 100. */
@Component({ selector: 'g-os-battery-meter', templateUrl: './battery-meter.component.gtpl' })
export class BatteryMeterComponent {
  readonly icon = input('');
  readonly level = input(0);
  readonly sizes = input.required<MeterSizes>();
  /** The icon is under the bar, instead of before it. */
  readonly stacked = input(false);
  /** The style of the level: empty for the accent colour of the system. */
  readonly levelStyle = input('');
  /** The level in words, or nothing. */
  readonly text = input('');
  readonly textStyle = input('');

  /** Half of the space between two devices on each side: a repeated block does not space its items. */
  sideStyle(): string {
    return `padding: 0 ${Math.round(this.sizes().spacing / 2)}px;`;
  }

  iconStyle(): string {
    return sizeStyle(this.sizes().icon, this.sizes().icon);
  }

  trackStyle(): string {
    return sizeStyle(this.sizes().barWidth, this.sizes().barHeight);
  }

  filled(): number {
    return levelHeight(this.level(), this.sizes().barHeight);
  }
}
