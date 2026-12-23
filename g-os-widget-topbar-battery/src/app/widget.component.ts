import Gio from 'gi://Gio';
import {
  Component, effect, createUPowerDisplayDeviceProxy, input, readUPowerBatteryInfo, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type {CompactApi} from '../../../g-os/types/compact-view.js';
import {batteryCompact, type BatteryReading} from './battery-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface TopbarBatteryConfig {
  readonly color: string;
  readonly [key: string]: string | number | boolean;
}

/** The UPower proxy: its cached properties are updated by UPower, which emits `g-properties-changed`. */
type DisplayDevice = Parameters<typeof readUPowerBatteryInfo>[0];

/** The battery level in the top bar, read from UPower. g-os draws it: the template is empty. */
@Component({selector: 'g-os-topbar-battery-widget', templateUrl: './widget.component.gtpl'})
export default class TopbarBatteryComponent {
  readonly context = input.required<GosWidgetContext<TopbarBatteryConfig>>();
  private readonly reading = signal<BatteryReading | null>(null);
  private destroyed = false;

  onInit(): void {
    const {api, config} = this.context();
    const {compact, setEmpty} = api as unknown as CompactApi;
    effect(() => compact(batteryCompact(this.reading.get(), config.color ?? '#ffffff')));
    effect(() => setEmpty(this.reading.get() === null));
    api.onCleanup(() => { this.destroyed = true; });
    createUPowerDisplayDeviceProxy(Gio as unknown as Parameters<typeof createUPowerDisplayDeviceProxy>[0])
      .then((device) => {
        if (this.destroyed) return;
        api.connect(device, 'g-properties-changed', () => this.update(device as DisplayDevice));
        this.update(device as DisplayDevice);
      })
      .catch(() => { /* Without UPower, there is no battery to show. */ });
  }

  private update(device: DisplayDevice): void {
    try {
      this.reading.set(readUPowerBatteryInfo(device));
    } catch {
      this.reading.set(null);
    }
  }
}
