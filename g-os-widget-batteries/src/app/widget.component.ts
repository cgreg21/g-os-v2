import Gio from 'gi://Gio';
import { Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  batteriesOf, chargeColor, isLow, percentText, textStyle, type BatteriesConfig, type BatteryDevice,
} from './batteries-format.ts';
import { BatteryMeterComponent } from './battery-meter.component.ts';
import { BatteryRingComponent } from './battery-ring.component.ts';
import {
  desktopRoom, dockRoom, itemStyle, lowestOf, meterSizes, ringSizes, rowSizes, sizeStyle, type MeterSizes, type RingSizes, type Room, type RowSizes,
} from './meter-layout.ts';
import { readAllDevices, watchDevices, type GioLike } from './upower.ts';

/** How often the levels are read again. */
const REFRESH_SECONDS = 30;
/** How many bars a Dock widget has room for. */
const DOCK_DEVICES = 4;
const TILE_DEVICES = 2;

/** The batteries of the accessories, and of the computer when wanted. The Dock only shows them as bars. */
@Component({
  selector: 'g-os-batteries-widget',
  templateUrl: './widget.component.gtpl',
  imports: [BatteryMeterComponent, BatteryRingComponent],
})
export default class BatteriesWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'g-os-batteries';
  readonly context = input.required<GosWidgetContext<BatteriesConfig>>();
  readonly devices = signal<readonly BatteryDevice[]>([]);
  readonly topbarText = 13;
  private destroyed = false;
  private reading = false;

  onInit(): void {
    const { api } = this.context();
    api.onCleanup(() => { this.destroyed = true; });
    const { setEmpty, setCalling } = api as unknown as CompactApi;
    effect(() => setEmpty(this.devices.get().length === 0));
    effect(() => setCalling?.(this.devices.get().some(isLow)));
    void this.refresh();
    api.onCleanup(watchDevices(Gio as unknown as GioLike, () => { void this.refresh(); }));
    api.every(REFRESH_SECONDS * 1000, () => { void this.refresh(); });
  }

  private async refresh(): Promise<void> {
    if (this.reading || this.destroyed) return;
    this.reading = true;
    try {
      const batteries = batteriesOf(await readAllDevices(Gio as unknown as GioLike), this.context().config.computer);
      if (!this.destroyed) this.devices.set(batteries);
    }
    catch {
      // Without UPower, there is no battery to show.
      if (!this.destroyed) this.devices.set([]);
    }
    finally {
      this.reading = false;
    }
  }

  isBars(): boolean {
    return this.isDock() || this.context().config.style === 'Barres';
  }

  isRings(): boolean {
    return this.context().config.style === 'Anneaux';
  }

  private room(): Room {
    const { instance } = this.context();
    return this.isDock() ? dockRoom(this.iconSize(), this.isSquareDock()) : desktopRoom(instance.columns, instance.rows);
  }

  sizes(): MeterSizes {
    const { config, target } = this.context();
    return meterSizes(this.isSquareDock() ? 'tile' : target, this.room(), this.shown().length, config.percent && !this.isDock() ? config['text-size'] : 0);
  }

  rings(): RingSizes {
    const { config } = this.context();
    return ringSizes(this.room(), this.devices.get().length, config['ring-size'], config['text-size']);
  }

  ringStyle(index: number): string {
    return itemStyle(this.rings().item, this.rings().spacing, index);
  }

  rows(): RowSizes {
    return rowSizes(this.room(), this.devices.get().length, this.context().config['text-size']);
  }

  rowStyle(): string {
    return sizeStyle(this.rows().width, this.rows().height);
  }

  /** The icon is under its bar, or before it where the room is wide and low. */
  isStacked(): boolean {
    return this.isDesktop() || this.isSquareDock();
  }

  shown(): readonly BatteryDevice[] {
    if (!this.isDock()) return this.devices.get();
    return lowestOf(this.devices.get(), this.isSquareDock() ? TILE_DEVICES : DOCK_DEVICES);
  }

  levelStyle(battery: BatteryDevice): string {
    return isLow(battery) ? `background-color: ${this.context().config['low-color']};` : '';
  }

  barText(battery: BatteryDevice): string {
    return this.context().config.percent && !this.isDock() ? `${battery.percentage} %` : '';
  }

  tintOf(battery: BatteryDevice): string {
    const config = this.context().config;
    return chargeColor(battery, config['accent-color'], config['low-color']);
  }

  percentOf(battery: BatteryDevice): string {
    return percentText(battery);
  }

  textStyle(size: number): string {
    return textStyle(size, this.context().config.color, false);
  }

  /** Top bar: every device on one line, as "Nom 78 %". */
  summary(): string {
    return this.devices.get().map((battery) => `${battery.name} ${this.percentOf(battery)}`).join('   ');
  }
}
