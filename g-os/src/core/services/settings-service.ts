import type Gio from 'gi://Gio';
import { ResourceScope, connectGObjectSignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { EXTENSION, type ExtensionInfo } from './tokens.ts';
import { matchesKey, type KeyFilter } from 'gnome-extension-framework/runtime';

/**
 * The g-os GSettings, shared by every service. Services subscribe to the keys they own with `watch`, instead
 * of one large `changed` handler that knows every feature (g-os 1, extension.ts).
 */
export class SettingsService implements Service {
  static readonly deps = [EXTENSION];
  readonly settings: Gio.Settings;
  private readonly scope = new ResourceScope();
  private readonly watchers = new Set<{ filter: KeyFilter; callback: (key: string) => void }>();

  constructor(extension: ExtensionInfo) {
    this.settings = extension.getSettings();
  }

  start(): void {
    connectGObjectSignal(this.settings, 'changed', (_settings, key) => {
      for (const watcher of [...this.watchers]) {
        if (matchesKey(watcher.filter, key as string)) watcher.callback(key as string);
      }
    }, this.scope);
  }

  stop(): void {
    this.scope.dispose();
    this.watchers.clear();
  }

  /** Calls `callback` when a matching key changes. The subscription ends with `scope`. */
  watch(filter: KeyFilter, callback: (key: string) => void, scope: ResourceScope): void {
    const watcher = { filter, callback };
    this.watchers.add(watcher);
    scope.add(() => this.watchers.delete(watcher));
  }

  bool(key: string): boolean { return this.settings.get_boolean(key); }
  int(key: string): number { return this.settings.get_int(key); }
  double(key: string): number { return this.settings.get_double(key); }
  string(key: string): string { return this.settings.get_string(key); }
  strv(key: string): string[] { return this.settings.get_strv(key); }

  /** Writes only writable keys whose value changes, so no useless `changed` signal is emitted. */
  setString(key: string, value: string): void {
    if (this.settings.is_writable(key) && this.settings.get_string(key) !== value) this.settings.set_string(key, value);
  }

  setBool(key: string, value: boolean): void {
    if (this.settings.is_writable(key) && this.settings.get_boolean(key) !== value) this.settings.set_boolean(key, value);
  }

  setInt(key: string, value: number): void {
    if (this.settings.is_writable(key) && this.settings.get_int(key) !== value) this.settings.set_int(key, value);
  }

  setStrv(key: string, value: readonly string[]): void {
    const current = this.settings.get_strv(key);
    if (this.settings.is_writable(key) && (current.length !== value.length || current.some((item, index) => item !== value[index]))) {
      this.settings.set_strv(key, [...value]);
    }
  }
}
