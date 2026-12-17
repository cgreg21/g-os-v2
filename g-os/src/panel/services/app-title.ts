import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { AppMenu } from 'resource:///org/gnome/shell/ui/appMenu.js';
import { GtkGlobalMenu } from './global-menu.ts';
import { addMenuButton } from './buttons.ts';
import { attachLayoutItem, applyLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';
import { createGlobalMenuBox } from '../components/panel-frame.ts';

// Options AppIcon passes to its menu in appDisplay.js. The type declarations misspell
// `showSingleWindows`, the name the Shell reads, hence the cast.
const APP_ICON_MENU_OPTIONS = { favoritesSection: true, showSingleWindows: true } as any;

/**
 * The name of the focused application, opening the Shell's application menu (the one of its Dock icon). On the
 * desktop the menu is empty: the title opens the desktop right-click menu instead.
 */
export function createAppTitle(bar: PanelBar): void {
  const { deps } = bar;
  const button = addMenuButton(bar, {
    text: deps.focus.focus.get().appName ?? '', labelClass: 'g-os-active-app', accessibleName: 'Application', styleClass: 'g-os-app-menu',
    createMenu: (source: Clutter.Actor) => new AppMenu(source, St.Side.TOP, APP_ICON_MENU_OPTIONS),
  });
  bar.appLabel = button.panelLabel;
  bar.appButton = button;
  bar.panel.add_child(button.container);
  const openDesktopMenu = () => {
    if (deps.focus.focus.get().app) return;
    const [x, y] = button.get_transformed_position();
    const [width, height] = button.get_transformed_size();
    deps.desktopMenu.open(bar.screen.index, x, y, width, height);
  };
  button.connect('clicked', openDesktopMenu);
  button.connect('popup-menu', openDesktopMenu);
  syncAppTitleVisibility(bar);
}

export function syncAppTitleVisibility(bar: PanelBar): void {
  const visible = bar.deps.settings.bool('show-active-app');
  bar.appLabel.visible = visible;
  bar.appButton.container.visible = visible;
}

/** Follows the focused window: title, application menu and global menu. */
export function updateAppTitle(bar: PanelBar): void {
  const focus = bar.deps.focus.focus.get();
  if (bar.appLabel.text !== focus.appName) bar.appLabel.text = focus.appName;
  bar.appButton.menu.setApp(focus.app);
  bar.globalMenu?.setWindow(focus.window);
}

/** The menus of the focused GTK or D-Bus application, shown in the bar when "Menu global" is on. */
export function syncGlobalMenu(bar: PanelBar): void {
  const { settings, tray } = bar.deps;
  const enabled = settings.bool('global-menu-enabled');
  if (bar.globalMenu && enabled && bar.globalMenuRegistrar === tray.registrar.get()) return;
  bar.items.delete('global-menu');
  bar.globalMenu?.destroy();
  bar.globalMenuBox?.destroy();
  bar.globalMenu = null;
  bar.globalMenuBox = null;
  if (!enabled) return;
  bar.globalMenuBox = createGlobalMenuBox();
  bar.globalMenuRegistrar = tray.registrar.get();
  if (bar.zones) {
    bar.items.set('global-menu', bar.globalMenuBox);
    attachLayoutItem(bar, 'global-menu', bar.globalMenuBox);
    applyLayout(bar);
  } else {
    bar.panel.insert_child_at_index(bar.globalMenuBox, bar.panel.get_children().indexOf(bar.appButton.container) + 1);
  }
  bar.globalMenu = new GtkGlobalMenu(bar.globalMenuBox, {
    menuManager: Main.panel.menuManager, uiGroup: Main.uiGroup,
    registrar: bar.globalMenuRegistrar, timestamp: () => global.get_current_time(), stylePrefix: 'g-os',
    getButtonMetrics: () => bar.metrics ?? null,
  } as any);
  bar.globalMenu.setWindow(bar.deps.focus.focus.get().window);
}
