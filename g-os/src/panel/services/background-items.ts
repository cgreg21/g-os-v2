import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Util from 'resource:///org/gnome/shell/misc/util.js';
import { lookupApp } from '../../core/services/apps.ts';
import { applyNativeMenuTheme } from '../models/menu-theme.ts';
import { backgroundAppLayoutId } from '../models/panel-layout.ts';
import { readBackgroundAppIconOverrides, readDetectedBackgroundApps, writeDetectedBackgroundApps } from '../models/background-app-icon-settings.ts';
import { addButton } from './buttons.ts';
import { attachLayoutItem, reloadLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';
import { gioIcon } from 'gnome-extension-framework/ui';

/**
 * One icon per application GNOME reports as running in the background without a window (the list of Quick
 * Settings). A click opens the application, its menu can quit it.
 */
export function syncBackgroundItems(bar: PanelBar): void {
  if (!bar.zones) return;
  const settings = bar.deps.settings.settings;
  const running = new Map<string, { app: any; message: string }>();
  const detected: Record<string, string> = {};
  for (const { appId, message } of bar.deps.tray.backgroundApps?.apps() ?? []) {
    const app = lookupApp(`${appId}.desktop`);
    if (!app) continue;
    running.set(backgroundAppLayoutId(appId), { app, message: message ?? "" });
    detected[appId] = app.get_name();
  }
  if (JSON.stringify(readDetectedBackgroundApps(settings)) !== JSON.stringify(detected)) writeDetectedBackgroundApps(GLib, settings, detected);
  const overrides = readBackgroundAppIconOverrides(settings);
  let changed = false;
  for (const [id, button] of bar.backgroundButtons) {
    if (running.get(id)?.app === button.backgroundApp) continue;
    bar.items.delete(id);
    // Destroying the button also releases its menu and its drag source.
    button.destroy();
    bar.backgroundButtons.delete(id);
    changed = true;
  }
  for (const [id, { app, message }] of running) {
    let button = bar.backgroundButtons.get(id);
    if (!button) {
      button = createBackgroundButton(bar, app);
      bar.backgroundButtons.set(id, button);
      bar.items.set(id, button);
      attachLayoutItem(bar, id, button);
      changed = true;
    }
    const override = overrides[app.get_id().replace(/\.desktop$/, '')];
    if (override) {
      button.backgroundAppIcon.gicon = null;
      button.backgroundAppIcon.icon_name = override;
    } else {
      button.backgroundAppIcon.icon_name = '';
      button.backgroundAppIcon.gicon = app.get_icon();
    }
    button.accessible_name = message ? `${app.get_name()} — ${message}` : app.get_name();
    button.tooltip_text = button.accessible_name;
  }
  if (changed) reloadLayout(bar);
}

function createBackgroundButton(bar: PanelBar, app: any): any {
  const button = addButton(bar, { gicon: app.get_icon(), accessibleName: app.get_name(), styleClass: 'g-os-background-app-button' });
  button.backgroundApp = app;
  button.backgroundAppIcon = button.panelIcon;
  button.y_align = Clutter.ActorAlign.CENTER;
  const open = () => {
    Main.overview.hide();
    app.activate();
  };
  const menu = new PopupMenu.PopupMenu(button, 0.5, St.Side.TOP);
  applyNativeMenuTheme(menu, 'g-os-popup');
  Main.uiGroup.add_child(menu.actor);
  menu.actor.hide();
  menu.addAction(`Ouvrir ${app.get_name()}`, open, gioIcon('window-new-symbolic'));
  menu.addAction('Quitter', () => quit(app), gioIcon('application-exit-symbolic'));
  Main.panel.menuManager.addMenu(menu);
  button.connect('clicked', open);
  button.connect('popup-menu', () => menu.open());
  button.connect('button-press-event', (_actor: unknown, event: Clutter.Event) => {
    if (event.get_button() !== 3) return Clutter.EVENT_PROPAGATE;
    menu.toggle();
    return Clutter.EVENT_STOP;
  });
  button.connect('destroy', () => {
    Main.panel.menuManager.removeMenu(menu);
    menu.destroy();
  });
  return button;
}

function quit(app: any): void {
  app.activate_action('quit', null, 0, -1, null, (source: any, result: Gio.AsyncResult) => {
    try {
      source.activate_action_finish(result);
    } catch {
      // Same last resort as GNOME Shell: a sandboxed application that offers no quit action is stopped
      // through Flatpak.
      try {
        (Util as any).trySpawn(['flatpak', 'kill', app.get_id().replace(/\.desktop$/, '')]);
      } catch (error) {
        console.error('g-os: application en arrière-plan', error);
      }
    }
  });
}
