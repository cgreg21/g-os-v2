import Gio from 'gi://Gio';
import { dbusProxy, ResourceScope } from 'gnome-extension-framework/runtime';
import type { SettingsService } from '../../core/services/settings-service.ts';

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
    dbusProxy<Gio.DBusProxy>(Gio, { bus: 'system', name: 'org.freedesktop.UPower', path: '/org/freedesktop/UPower' }, this.scope).then((power) => {
      this.power = power;
      this.scope.connect(power, 'g-properties-changed', () => this.sync());
      this.sync();
    }).catch(() => { /* Stopped, or a computer without UPower: it is never on battery. */ });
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
