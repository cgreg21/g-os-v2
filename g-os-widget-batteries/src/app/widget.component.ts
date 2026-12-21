import Gio from 'gi://Gio';
import { Component, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import {
  batteriesOf, chargeColor, fitScale, percentText, textStyle, type BatteriesConfig, type BatteryDevice,
} from './batteries-format.ts';
import { BatteryRingComponent } from './battery-ring.component.ts';
import { readAllDevices, type GioLike } from './upower.ts';

/** The parts of the root St actor used to measure the widget. */
interface SizedActor {
  get_stage(): unknown;
  get_width(): number;
  get_height(): number;
  get_preferred_width(forHeight: number): number[];
  get_preferred_height(forWidth: number): number[];
}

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
  private actor: SizedActor | null = null;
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
    }
  }

  /** Called by widget.ts with the root actor: the sizes follow the widget. */
  bindSize(root: object): void {
    const actor = root as SizedActor;
    this.actor = actor;
    const { api } = this.context();
    api.connect(actor, 'notify::width', () => this.fit());
    api.connect(actor, 'notify::height', () => this.fit());
    this.fit();
  }

  private fit(): void {
    const actor = this.actor;
    // A widget being removed still gets size notifications: measuring it then makes St warn about a detached actor.
    if (!actor || this.destroyed || !actor.get_stage()) return;
    const [, naturalWidth] = actor.get_preferred_width(-1);
    const [, naturalHeight] = actor.get_preferred_height(-1);
    const current = this.scale.get();
    const next = fitScale({ width: naturalWidth, height: naturalHeight }, { width: actor.get_width(), height: actor.get_height() }, current);
    if (next !== null && Math.abs(next - current) > 0.01) this.scale.set(next);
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
