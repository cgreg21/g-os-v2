import Gio from 'gi://Gio';
import { dbusProxy, type ResourceScope } from 'gnome-extension-framework/runtime';

/** Whether the computer runs on its battery; `changed` is called when it may have changed, until the scope is disposed. */
export class PowerSupply {
  private power: Gio.DBusProxy | null = null;

  constructor(scope: ResourceScope, changed: () => void) {
    dbusProxy<Gio.DBusProxy>(Gio, { bus: 'system', name: 'org.freedesktop.UPower', path: '/org/freedesktop/UPower' }, scope).then((power) => {
      this.power = power;
      scope.connect(power, 'g-properties-changed', changed);
      changed();
    }).catch(() => { /* Stopped, or a computer without UPower: it is never on battery. */ });
  }

  get onBattery(): boolean {
    return this.power?.get_cached_property('OnBattery')?.unpack() === true;
  }
}
