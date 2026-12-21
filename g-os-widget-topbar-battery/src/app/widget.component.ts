import Gio from 'gi://Gio';
import {
  Component, createUPowerDisplayDeviceProxy, input, readUPowerBatteryInfo, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';

/** Values of the `configuration` fields declared in widget.json. */
export interface TopbarBatteryConfig {
  readonly color: string;
  readonly [key: string]: string | number | boolean;
}

/** The UPower proxy: its cached properties are updated by UPower, which emits `g-properties-changed`. */
type DisplayDevice = Parameters<typeof readUPowerBatteryInfo>[0];

/** The battery level in the top bar, read from UPower. */
@Component({selector: 'g-os-topbar-battery-widget', templateUrl: './widget.component.gtpl'})
export default class TopbarBatteryComponent {
  readonly context = input.required<GosWidgetContext<TopbarBatteryConfig>>();
  readonly level = signal('…');
  private destroyed = false;

  onInit(): void {
    const {api} = this.context();
    api.onCleanup(() => { this.destroyed = true; });
    createUPowerDisplayDeviceProxy(Gio as unknown as Parameters<typeof createUPowerDisplayDeviceProxy>[0])
      .then((device) => {
        if (this.destroyed) return;
        api.connect(device, 'g-properties-changed', () => this.update(device as DisplayDevice));
        this.update(device as DisplayDevice);
      })
      .catch(() => {
        if (!this.destroyed) this.level.set('—');
      });
  }

  labelStyle(): string {
    return `color: ${this.context().config.color ?? '#ffffff'};`;
  }

  private update(device: DisplayDevice): void {
    try {
      const info = readUPowerBatteryInfo(device);
      this.level.set(info ? `${Math.round(info.percentage)} %` : 'Pas de batterie');
    } catch {
      this.level.set('—');
    }
  }
}
