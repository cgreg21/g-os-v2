import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Keyboard from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { SearchService } from './search-service.ts';

const BINDING = 'spotlight-search';
const ENABLED = 'enable-spotlight';
const FALLBACKS = ['<Control><Alt>space', '<Super><Control>space'];
const MODES = Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP;
const SYSTEM = 'org.gnome.desktop.wm.keybindings';
/** GNOME changes the keyboard with Super+Space. With a single keyboard, its action does nothing. */
const CHANGE_KEYBOARD = 'switch-input-source';

const normalize = (accelerator: string) => accelerator.toLowerCase().replace('<primary>', '<control>');

/** Takes the shortcut that changes the keyboard from GNOME. Returns what gives it back. */
function takeKeyboardShortcut(system: Gio.Settings): () => void {
  Main.wm.removeKeybinding(CHANGE_KEYBOARD);
  return () => {
    const manager = (Keyboard as any).getInputSourceManager();
    manager._keybindingAction = Main.wm.addKeybinding(CHANGE_KEYBOARD, system, Meta.KeyBindingFlags.NONE, Shell.ActionMode.ALL,
      manager._switchInputSource.bind(manager));
  };
}

/**
 * Keyboard shortcut of the quick search. Shortcuts GNOME already uses are skipped; when all the requested ones are
 * taken, the first free fallback is used instead.
 */
export class SearchShortcutService implements Service {
  private readonly scope = new ResourceScope();
  /** What is bound, until the next change. */
  private bound = new ResourceScope();
  private readonly system = new Gio.Settings({ schema_id: SYSTEM });
  private readonly keyboards = new Gio.Settings({ schema_id: 'org.gnome.desktop.input-sources' });

  constructor(private readonly settings: SettingsService, private readonly search: SearchService) {}

  start(): void {
    this.settings.watch([ENABLED, BINDING], () => this.sync(), this.scope);
    this.scope.connect(this.system, 'changed', () => this.sync());
    this.scope.connect(this.keyboards, 'changed::sources', () => this.sync());
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.bound.dispose();
  }

  private sync(): void {
    this.bound.dispose();
    this.bound = new ResourceScope();
    const { settings } = this.settings;
    if (!settings.get_boolean(ENABLED)) return;
    const requested = settings.get_strv(BINDING);
    const usedBy = (key: string) => this.system.get_strv(key).map(normalize);
    const wanted = (accelerators: readonly string[]) => requested.some((accelerator) => accelerators.includes(normalize(accelerator)));
    const single = this.keyboards.get_value('sources').n_children() < 2;
    const taken = single && wanted(usedBy(CHANGE_KEYBOARD));
    const occupied = this.system.settings_schema.list_keys().filter((key) => !(taken && key === CHANGE_KEYBOARD)).flatMap(usedBy);
    let binding: Gio.Settings = settings;
    if (wanted(occupied)) {
      const available = requested.filter((accelerator) => !occupied.includes(normalize(accelerator)));
      const fallback = FALLBACKS.find((accelerator) => !occupied.includes(normalize(accelerator)));
      if (fallback && !available.length) available.push(fallback);
      binding = new Gio.Settings({ settings_schema: settings.settings_schema, backend: Gio.memory_settings_backend_new() });
      binding.set_strv(BINDING, available);
    }
    if (taken) this.bound.add(takeKeyboardShortcut(this.system));
    if (Main.wm.addKeybinding(BINDING, binding, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, () => this.search.toggle()) !== Meta.KeyBindingAction.NONE)
      this.bound.add(() => Main.wm.removeKeybinding(BINDING));
  }
}
