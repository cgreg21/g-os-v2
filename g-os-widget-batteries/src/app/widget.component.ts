import Gio from 'gi://Gio';
import { Component, fitOnResize, GosUtilityWidget, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import {
  batteriesOf, chargeColor, isLow, percentText, textStyle, type BatteriesConfig, type BatteryDevice,
} from './batteries-format.ts';
import { BatteryMeterComponent } from './battery-meter.component.ts';
import { BatteryRingComponent } from './battery-ring.component.ts';
import { dockScale, lowestOf, meterSizes, type MeterSizes } from './meter-layout.ts';
import { readAllDevices, type GioLike } from './upower.ts';

/** How often the levels are read again: UPower signals changes, but polling keeps the list simple. */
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
  readonly status = signal('Chargement…');
  /** Factor applied to the configured sizes, so the widget follows its size. */
  readonly scale = signal(1);
  private shrinkToFit: (() => void) | null = null;
  private destroyed = false;
  private reading = false;

  onInit(): void {
    const { api } = this.context();
    api.onCleanup(() => { this.destroyed = true; });
    void this.refresh();
    api.every(REFRESH_SECONDS * 1000, () => { void this.refresh(); });
  }

  private async refresh(): Promise<void> {
    if (this.reading || this.destroyed) return;
    this.reading = true;
    try {
      const batteries = batteriesOf(await readAllDevices(Gio as unknown as GioLike), this.context().config.computer);
      if (this.destroyed) return;
      // The fit only shrinks: it starts again when there is more room for each device.
      if (batteries.length !== this.devices.get().length) this.scale.set(1);
      this.devices.set(batteries);
      this.status.set(batteries.length ? '' : this.context().config.computer ? 'Aucune batterie' : 'Aucun accessoire');
    }
    catch (error) {
      if (this.destroyed) return;
      this.devices.set([]);
      this.status.set(error instanceof Error ? error.message : 'UPower indisponible');
    }
    finally {
      this.reading = false;
      if (!this.destroyed) this.shrinkToFit?.();
    }
  }

  /** Called by widget.ts with the root actor: on the desktop, the sizes follow the widget. */
  bindSize(root: object): void {
    if (this.isDesktop()) this.shrinkToFit = fitOnResize(this.context().api, root, this.scale);
  }

  isBars(): boolean {
    return this.isDock() || this.context().config.style === 'Barres';
  }

  isRings(): boolean {
    return this.context().config.style === 'Anneaux';
  }

  sizes(): MeterSizes {
    return meterSizes(this.context().target, this.isDock() ? dockScale(this.iconSize()) : this.scale.get());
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

  ringSize(): number {
    return Math.round(this.context().config['ring-size'] * this.scale.get());
  }

  tintOf(battery: BatteryDevice): string {
    const config = this.context().config;
    return chargeColor(battery, config['accent-color'], config['low-color']);
  }

  percentOf(battery: BatteryDevice): string {
    return percentText(battery);
  }

  textStyle(): string {
    const config = this.context().config;
    if (this.isTopbar()) return textStyle(13, config.color, false);
    return textStyle(config['text-size'] * this.scale.get(), config.color, false);
  }

  /** Top bar: every device on one line, as "Nom 78 %". */
  summary(): string {
    return this.devices.get().map((battery) => `${battery.name} ${this.percentOf(battery)}`).join('   ');
  }
}
