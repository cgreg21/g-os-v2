import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import Clutter from 'gi://Clutter';
import { createMenuSection } from '../models/menu-layout.ts';
import { appendLayoutActions } from '../../core/services/layout-menu.ts';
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
  const menu = button.menu;
  const toolkit = { St, Clutter, PopupMenu };

  menu.addMenuItem(createMenuSection(toolkit, 'Naviguer'));
  menu.addAction('Vue d’ensemble', () => Main.overview.show(), 'focus-windows-symbolic');
  menu.addAction('Applications', () => Main.overview.showApps(), 'view-app-grid-symbolic');
  menu.addAction('Rechercher', () => Main.overview.focusSearch(), 'system-search-symbolic');
  const desktop = menu.addAction(deps.desktop.actionName(), () => deps.desktop.toggle(), 'user-desktop-symbolic');
  const concentration = menu.addAction('Mode concentration', () => deps.settings.setBool(CONCENTRATION, !deps.settings.bool(CONCENTRATION)),
    'notifications-disabled-symbolic');
  menu.addAction('Rappels', () => deps.reminders.toggle(), 'alarm-symbolic');
  const miniWindow = menu.addAction('Mini-fenêtre', () => deps.miniWindow.toggle(), 'view-restore-symbolic');
  const layouts = menu.addAction('Dispositions de fenêtres', () => deps.tiling.toggleLayouts(), 'view-grid-symbolic');

  menu.addMenuItem(createMenuSection(toolkit, 'Réglages'));
  menu.addAction('Préférences', () => deps.extension.openPreferences(), 'preferences-other-symbolic');
  const refreshProfiles = appendProfileMenu(menu, deps.settings.settings);
  bar.scope.add(appendLayoutActions(menu, deps.layout));
  const extensions = menu.addAction('Gérer les extensions', () => activateApp(...EXTENSIONS_APPS), 'application-x-addon-symbolic');
  const settings = menu.addAction('Paramètres système', () => activateApp(SETTINGS_APP), 'preferences-system-symbolic');

  menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
  const actions = SystemActions.getDefault() as any;
  const lock = menu.addAction('Verrouiller la session', () => {
    if (actions.canLockScreen) actions.activateLockScreen();
  }, 'system-lock-screen-symbolic');
  const lockSignal = actions.connect('notify::can-lock-screen', () => lock.setSensitive(actions.canLockScreen));
  bar.scope.add(() => actions.disconnect(lockSignal));

  const refresh = () => {
    desktop.label.text = deps.desktop.actionName();
    concentration.label.text = deps.settings.bool(CONCENTRATION) ? 'Quitter le mode concentration' : 'Mode concentration';
    miniWindow.label.text = deps.miniWindow.active ? 'Quitter la mini-fenêtre' : 'Mini-fenêtre';
    miniWindow.setSensitive(deps.miniWindow.active || deps.miniWindow.candidate() !== null);
    layouts.visible = deps.tiling.enabled;
    extensions.setSensitive(Boolean(lookupApp(...EXTENSIONS_APPS)));
    settings.setSensitive(Boolean(lookupApp(SETTINGS_APP)));
    lock.setSensitive(actions.canLockScreen);
  };
  refresh();
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (!open) return;
    refresh();
    refreshProfiles();
  });
}

export function updateLauncherIcon(bar: PanelBar): void {
  if (bar.launcherIcon) bar.launcherIcon.gicon = bar.deps.launcherIcon();
}
