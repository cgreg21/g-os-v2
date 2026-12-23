import { Component, input } from 'gnome-extension-framework/runtime';
import { itemStyle, levelHeight, sizeStyle, type MeterSizes } from './meter-layout.ts';

/** The icon of a device and a vertical bar filled from the bottom, up to its level from 0 to 100. */
@Component({ selector: 'g-os-battery-meter', templateUrl: './battery-meter.component.gtpl' })
export class BatteryMeterComponent {
  readonly icon = input('');
  readonly level = input(0);
  readonly sizes = input.required<MeterSizes>();
  /** The icon is under the bar, instead of before it. */
  readonly stacked = input(false);
  /** Its place among the devices. */
  readonly index = input(0);
  /** The style of the level: empty for the accent colour of the system. */
  readonly levelStyle = input('');
  /** The level in words, or nothing. */
  readonly text = input('');
  readonly textStyle = input('');

  /** A text beside its bar makes the device wider than planned. */
  placeStyle(): string {
    const { item, spacing } = this.sizes();
    return this.stacked() || !this.text() ? itemStyle(item, spacing, this.index()) : `margin-left: ${this.index() > 0 ? spacing : 0}px;`;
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
