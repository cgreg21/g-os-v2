import Gio from 'gi://Gio';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { SettingsService } from '../../core/services/settings-service.ts';

const UPOWER = 'org.freedesktop.UPower';
/** The choices of `light-effects`; 1 is the power saver mode alone. */
const NEVER = 0;
const ON_BATTERY = 2;

/** "Couper les flous": tells when the blurs have to be put aside to save energy, and when they can come back. */
export class LightEffects {
  private readonly scope = new ResourceScope();
  private readonly profiles = Gio.PowerProfileMonitor.dup_default();
  private power: Gio.DBusProxy | null = null;

  constructor(private readonly settings: SettingsService, private readonly changed: (light: boolean) => void) {
    this.scope.connect(this.profiles, 'notify::power-saver-enabled', () => this.sync());
    const cancellable = new Gio.Cancellable();
    this.scope.add(() => cancellable.cancel());
    Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null, UPOWER, '/org/freedesktop/UPower', UPOWER, cancellable, (_source, result) => {
      try {
        this.power = Gio.DBusProxy.new_for_bus_finish(result);
      } catch {
        // Stopped, or a computer without UPower: it is never on battery.
        return;
      }
      this.scope.connect(this.power, 'g-properties-changed', () => this.sync());
      this.sync();
    });
    this.sync();
  }

  sync(): void {
    const choice = this.settings.int('light-effects');
    const onBattery = choice === ON_BATTERY && this.power?.get_cached_property('OnBattery')?.unpack() === true;
    this.changed(choice !== NEVER && (this.profiles.power_saver_enabled || onBattery));
  }

  destroy(): void {
    this.scope.dispose();
  }
}
