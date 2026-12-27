import Gio from 'gi://Gio';
import type GLib from 'gi://GLib';

/** GLib stops the program, the Shell included, when more than 255 keys change at once. */
const MOST = 200;

/** Changes many settings together: those that listen to them hear of them in a few groups, not key by key. */
export class SettingsBatch {
  readonly target: Gio.Settings;
  private pending = 0;

  constructor(settings: Gio.Settings) {
    this.target = Gio.Settings.new_full(settings.settings_schema, null, null);
    this.target.delay();
  }

  set(key: string, value: GLib.Variant): void {
    if (this.target.get_value(key).equal(value)) return;
    this.target.set_value(key, value);
    this.count();
  }

  reset(key: string): void {
    if (!this.target.get_user_value(key)) return;
    this.target.reset(key);
    this.count();
  }

  apply(): void {
    this.target.apply();
    this.pending = 0;
  }

  private count(): void {
    if (++this.pending >= MOST) this.apply();
  }
}
