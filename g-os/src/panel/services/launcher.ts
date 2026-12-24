import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import Clutter from 'gi://Clutter';
import { signal } from 'gnome-extension-framework/runtime';
import type { MenuTile } from '../components/menu-tiles.ts';
import { createMenuTilesItem } from '../models/menu-layout.ts';
import { toggleLayoutEditing } from '../../core/services/layout-menu.ts';
import { appendProfileMenu } from '../../core/services/profile-menu.ts';
import { activateApp, lookupApp, SETTINGS_APP } from '../../core/services/apps.ts';
import { CONCENTRATION } from '../../concentration/models/concentration.ts';
import { addMenuButton } from './buttons.ts';
import type { PanelBar } from './panel-bar.ts';

const EXTENSIONS_APPS = ['org.gnome.Extensions.desktop', 'gnome-extensions-app.desktop'];

/** The applications button at the left of the bar, with its navigation, settings and session menu. */
export function createLauncher(bar: PanelBar): void {
  const { deps } = bar;
  const button = addMenuButton(bar, {
    gicon: deps.launcherIcon(), fallbackGicon: deps.gnomeLogo(), accessibleName: 'Applications', styleClass: 'g-os-panel-menu',
  });
  bar.launcherIcon = button.panelIcon;
  button.add_style_class_name('g-os-panel-menu');
  bar.launcherButton = button;
  bar.panel.add_child(button.container);
  fillLauncherMenu(bar, button.menu);
}

/** Where to go, what to turn on, then the settings: the session has its own button at the other end of the bar. */
function fillLauncherMenu(bar: PanelBar, menu: PopupMenu.PopupMenu): void {
  const { deps } = bar;
  const toolkit = { St, Clutter, PopupMenu };
  const [places, tools, configuration] = [signal<readonly MenuTile[]>([]), signal<readonly MenuTile[]>([]), signal<readonly MenuTile[]>([])];
  const leaving = (activate: () => void) => () => {
    menu.close();
    activate();
  };
  const refresh = () => {
    const concentration = deps.settings.bool(CONCENTRATION);
    places.set([
      { key: 'overview', label: 'Vue d’ensemble', iconName: 'focus-windows-symbolic', activate: leaving(() => Main.overview.show()) },
      { key: 'applications', label: 'Applications', iconName: 'view-app-grid-symbolic', activate: leaving(() => Main.overview.showApps()) },
      { key: 'search', label: 'Rechercher', iconName: 'system-search-symbolic', activate: leaving(() => Main.overview.focusSearch()) },
    ]);
    tools.set([
      { key: 'desktop', label: 'Bureau', accessibleName: deps.desktop.actionName(), iconName: 'user-desktop-symbolic', activate: leaving(() => deps.desktop.toggle()) },
      { key: 'concentration', label: 'Concentration', iconName: 'notifications-disabled-symbolic', active: concentration,
        activate: leaving(() => deps.settings.setBool(CONCENTRATION, !concentration)) },
      { key: 'reminders', label: 'Rappels', iconName: 'alarm-symbolic', activate: leaving(() => deps.reminders.toggle()) },
      { key: 'mini-window', label: 'Mini-fenêtre', iconName: 'view-restore-symbolic', active: deps.miniWindow.active,
        sensitive: deps.miniWindow.active || deps.miniWindow.candidate() !== null, activate: leaving(() => deps.miniWindow.toggle()) },
      ...(deps.tiling.enabled ? [{ key: 'layouts', label: 'Dispositions', accessibleName: 'Dispositions de fenêtres', iconName: 'view-grid-symbolic',
        activate: leaving(() => deps.tiling.toggleLayouts()) }] : []),
      { key: 'edit', label: 'Personnaliser', accessibleName: 'Modifier la disposition de la barre, du Dock et du bureau', iconName: 'document-edit-symbolic',
        active: deps.layout.editing.get(), activate: leaving(() => toggleLayoutEditing(deps.layout)) },
    ]);
    configuration.set([
      { key: 'preferences', label: 'Préférences', accessibleName: 'Préférences de g-os', iconName: 'preferences-other-symbolic', activate: leaving(() => deps.extension.openPreferences()) },
      { key: 'extensions', label: 'Extensions', accessibleName: 'Gérer les extensions', iconName: 'application-x-addon-symbolic',
        sensitive: Boolean(lookupApp(...EXTENSIONS_APPS)), activate: leaving(() => activateApp(...EXTENSIONS_APPS)) },
      { key: 'settings', label: 'Paramètres', accessibleName: 'Paramètres système', iconName: 'emblem-system-symbolic',
        sensitive: Boolean(lookupApp(SETTINGS_APP)), activate: leaving(() => activateApp(SETTINGS_APP)) },
    ]);
  };
  menu.addMenuItem(createMenuTilesItem(toolkit, places));
  menu.addMenuItem(createMenuTilesItem(toolkit, tools));
  const refreshProfiles = appendProfileMenu(menu, deps.settings.settings);
  menu.addMenuItem(createMenuTilesItem(toolkit, configuration));
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (!open) return;
    refresh();
    refreshProfiles();
  });
  refresh();
}

export function updateLauncherIcon(bar: PanelBar): void {
  if (bar.launcherIcon) bar.launcherIcon.gicon = bar.deps.launcherIcon();
}
