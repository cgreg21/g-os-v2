import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { isTerminal, typeSoon } from '../../core/services/typed-keys.ts';
import { composeMenus, type AppCommand, type AppFacts } from '../models/app-commands.ts';
import { MenuTreeClient } from './menu-tree-client.ts';

const MOST_WINDOWS = 12;

/** The menus of an application that gives none, made of what GNOME knows how to ask it. */
export class AppMenuClient extends MenuTreeClient {
  private readonly scope = new ResourceScope();
  private readonly groups: Record<string, Gio.DBusActionGroup> = {};
  private commands = new Map<number, AppCommand>();
  private windows: Meta.Window[] = [];
  private cancelKeys: (() => void) | null = null;

  constructor(private readonly window: Meta.Window, private readonly app: Shell.App) {
    super();
    const bus = window.get_gtk_unique_bus_name();
    const paths = { app: window.get_gtk_application_object_path(), win: window.get_gtk_window_object_path() };
    for (const [prefix, path] of Object.entries(paths)) {
      if (!bus || !path) continue;
      const group = Gio.DBusActionGroup.get(Gio.DBus.session, bus, path);
      this.groups[prefix] = group;
      for (const signal of ['action-added', 'action-removed', 'action-enabled-changed'] as const)
        this.scope.connect(group, signal, () => this.compose());
      // The first question makes the group fetch its actions.
      group.list_actions();
    }
    this.compose();
  }

  private facts(): AppFacts {
    const { window, app } = this;
    const info = app.get_app_info();
    const exported = new Set<string>();
    for (const [prefix, group] of Object.entries(this.groups)) {
      for (const name of group.list_actions())
        if (group.get_action_enabled(name) && !group.get_action_parameter_type(name)) exported.add(`${prefix}.${name}`);
    }
    this.windows = app.get_windows().filter((candidate) => !candidate.skip_taskbar).slice(0, MOST_WINDOWS)
      .sort((a, b) => a.get_stable_sequence() - b.get_stable_sequence());
    return {
      name: app.get_name(),
      canOpenWindow: app.can_open_new_window(),
      desktopActions: (info?.list_actions() ?? []).map((name) => ({ name, label: info!.get_action_name(name) ?? name })),
      terminal: isTerminal(window),
      exported,
      windows: this.windows.map((candidate) => ({ title: candidate.get_title() ?? '', current: candidate === window })),
      canMinimize: window.can_minimize(),
      canMaximize: window.can_maximize(),
      maximized: window.is_maximized(),
      fullscreen: window.is_fullscreen(),
      above: window.is_above(),
    };
  }

  private compose(): void {
    if (this.disposed) return;
    const { root, commands } = composeMenus(this.facts());
    this.commands = commands;
    this.apply(root);
  }

  aboutToShow(): void { this.compose(); }

  event(id: number): void {
    const command = this.commands.get(id);
    const { window, app } = this;
    const time = global.get_current_time();
    switch (command?.kind) {
      case 'keys':
        this.cancelKeys?.();
        this.cancelKeys = typeSoon((focused) => (focused === window ? command.accel : null));
        break;
      case 'exported': this.groups[command.group]?.activate_action(command.name, null); break;
      case 'desktop': app.launch_action(command.name, time, -1); break;
      case 'show': {
        const target = this.windows[command.index];
        if (target) Main.activateWindow(target);
        break;
      }
      case 'new-window': app.open_new_window(-1); break;
      case 'close': window.delete(time); break;
      case 'quit': app.request_quit(); break;
      case 'minimize': window.minimize(); break;
      case 'maximize': window.is_maximized() ? window.unmaximize() : window.maximize(); break;
      case 'fullscreen': window.is_fullscreen() ? window.unmake_fullscreen() : window.make_fullscreen(); break;
      case 'above': window.is_above() ? window.unmake_above() : window.make_above(); break;
    }
  }

  override destroy(): void {
    this.cancelKeys?.();
    this.scope.dispose();
    super.destroy();
  }
}
