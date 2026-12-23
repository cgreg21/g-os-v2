import type Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { gioIcon } from 'gnome-extension-framework/ui';
import { layoutName, seenWindows, toFraction, type LayoutWindow, type WindowLayout } from '../models/window-layouts.ts';
import { connectedScreens } from './connected-screens.ts';
import { canTile, frameOf, zoneOf } from './window-tiles.ts';

/** The desktop file of the application of a window; null when it has none, and could not be opened again. */
export function appOf(window: Meta.Window): string | null {
  const app = Shell.WindowTracker.get_default().get_window_app(window);
  return app && !app.is_window_backed() ? app.get_id() : null;
}

export function appIcon(id: string): Gio.Icon {
  return Shell.AppSystem.get_default().lookup_app(id)?.get_icon() ?? gioIcon('application-x-executable-symbolic');
}

/** The windows of the workspace as they are, under a name; null without any that could be opened again. */
export function currentLayout(typed: string): WindowLayout | null {
  const workspace = global.workspace_manager.get_active_workspace();
  const open = global.display.sort_windows_by_stacking(global.get_window_actors().map((actor) => actor.get_meta_window()!))
    .filter((window) => canTile(window) && !window.minimized && window.get_monitor() >= 0 && window.located_on_workspace(workspace));
  const windows = seenWindows(open.map((window) => ({ window, frame: frameOf(window) })))
    .flatMap(({ window, frame }) => {
      const app = appOf(window);
      return app ? [{ window, frame, app }] : [];
    });
  if (windows.length === 0) return null;
  const screens = Main.layoutManager.monitors.filter(({ index }) => windows.some(({ window }) => window.get_monitor() === index))
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const connected = connectedScreens();
  const names = windows.map(({ app }) => Shell.AppSystem.get_default().lookup_app(app)?.get_name() ?? app);
  return {
    name: layoutName(typed, names),
    auto: [], startup: false, workspace: 0,
    screens: screens.map((screen) => connected.find(({ index }) => index === screen.index)?.id ?? ''),
    windows: windows.map(({ window, frame, app }): LayoutWindow => ({
      app,
      title: windows.filter((other) => other.app === app).length > 1 ? window.title ?? '' : '',
      screen: screens.findIndex(({ index }) => index === window.get_monitor()),
      maximized: window.is_maximized(),
      zone: zoneOf(window),
      frame: toFraction(frame, Main.layoutManager.getWorkAreaForMonitor(window.get_monitor())),
    })),
  };
}
