import Gio from 'gi://Gio';
import { Component, fitOnResize, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import {
  batteriesOf, chargeColor, percentText, textStyle, type BatteriesConfig, type BatteryDevice,
} from './batteries-format.ts';
import { BatteryRingComponent } from './battery-ring.component.ts';
import { readAllDevices, type GioLike } from './upower.ts';

/** How often the levels are read again: UPower signals changes, but polling keeps the list simple. */
const REFRESH_SECONDS = 30;

@Component({
  selector: 'g-os-batteries-widget',
  templateUrl: './widget.component.gtpl',
  imports: [BatteryRingComponent],
})
export default class BatteriesWidgetComponent {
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
      const batteries = batteriesOf(await readAllDevices(Gio as unknown as GioLike));
      if (this.destroyed) return;
      this.devices.set(batteries);
      this.status.set(batteries.length ? '' : 'Aucune batterie détectée');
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

  /** Called by widget.ts with the root actor: the sizes follow the widget. */
  bindSize(root: object): void {
    this.shrinkToFit = fitOnResize(this.context().api, root, this.scale);
  }

  isRings(): boolean {
    return this.context().config.style !== 'Liste';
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
    if (this.context().target === 'topbar') return textStyle(13, config.color, false);
    return textStyle(config['text-size'] * this.scale.get(), config.color, false);
  }

  /** Top bar: every device on one line, as "Nom 78 %". */
  summary(): string {
    return this.devices.get().map((battery) => `${battery.name} ${this.percentOf(battery)}`).join('   ');
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }
}
