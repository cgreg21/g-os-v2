import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, connectGObjectSignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from './settings-service.ts';

const BINDING = 'spotlight-search';
const FALLBACKS = ['<Control><Alt>space', '<Super><Control>space'];

const normalize = (accelerator: string) => accelerator.toLowerCase().replace('<primary>', '<control>');

/**
 * Keyboard shortcut that opens the overview search. Shortcuts GNOME already uses are skipped; when all the
 * requested ones are taken, the first free fallback is used instead.
 */
export class SearchShortcutService implements Service {
  private readonly scope = new ResourceScope();
  private bound = false;
  private system: Gio.Settings | undefined;
  private fallback: Gio.Settings | undefined;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch(['enable-spotlight', BINDING], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.unbind();
  }

  private unbind(): void {
    if (this.bound) Main.wm.removeKeybinding(BINDING);
    this.bound = false;
    this.fallback = undefined;
  }

  private sync(): void {
    this.unbind();
    const settings = this.settings.settings;
    if (!settings.get_boolean('enable-spotlight')) return;
    if (!this.system) {
      this.system = new Gio.Settings({ schema_id: 'org.gnome.desktop.wm.keybindings' });
      connectGObjectSignal(this.system, 'changed', () => this.sync(), this.scope);
    }
    const system = this.system;
    const occupied = new Set(system.settings_schema.list_keys().flatMap((key) => system.get_strv(key)).map(normalize));
    const requested = settings.get_strv(BINDING);
    let binding: Gio.Settings = settings;
    if (requested.some((accelerator) => occupied.has(normalize(accelerator)))) {
      const available = requested.filter((accelerator) => !occupied.has(normalize(accelerator)));
      const fallback = FALLBACKS.find((accelerator) => !occupied.has(normalize(accelerator)));
      if (fallback && !available.length) available.push(fallback);
      this.fallback = new Gio.Settings({ settings_schema: settings.settings_schema, backend: Gio.memory_settings_backend_new() });
      this.fallback.set_strv(BINDING, available);
      binding = this.fallback;
    }
    const action = Main.wm.addKeybinding(BINDING, binding, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
      Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW, () => Main.overview.focusSearch());
    this.bound = action !== Meta.KeyBindingAction.NONE;
  }
}
