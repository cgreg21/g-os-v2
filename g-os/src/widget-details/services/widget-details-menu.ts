import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ownPopupMenu, ResourceScope, signal } from 'gnome-extension-framework/runtime';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import { activateApp, openSettingsPanel } from '../../core/services/apps.ts';
import { createMonthCalendar } from '../../panel/components/month-calendar.ts';
import { createMenuHeader, type MenuHeaderOptions } from '../../panel/models/menu-layout.ts';
import { applyNativeMenuTheme } from '../../panel/models/menu-theme.ts';
import type { PanelBar } from '../../panel/services/panel-bar.ts';
import { ViewScope } from '../../widget-system/models/view-scope.ts';
import { adaptColors } from '../../widget-system/services/adaptive-colors.ts';
import { WIDGET_PANEL_WIDTH, type WidgetInstance } from '../../widget-system/models/instances.ts';
import { createDetailList } from '../components/detail-list.ts';
import type { DetailRow } from '../models/detail-rows.ts';
import { detailIcon } from './detail-icon.ts';
import { batteryDetails, networkDetails, systemDetails, type DetailSource } from './detail-sources.ts';
import { diskDetails } from './disk-details.ts';

const TOOLKIT = { St, Clutter, PopupMenu };

/** What the details need of g-os: the bar and the Dock both have it. */
type DetailsDependencies = Pick<PanelBar['deps'], 'catalog' | 'data' | 'extension' | 'factory'>;
type Screen = PanelBar['screen'];

interface Details {
  readonly actor: (scope: ResourceScope, menu: PopupMenu.PopupMenu) => Clutter.Actor | null;
  /** What the menu is about, with where to see more; none for a view that says it itself. */
  readonly header?: Pick<MenuHeaderOptions, 'iconName' | 'title' | 'action'>;
}

const settings = (label: string, panel: string) => ({ label, activate: () => openSettingsPanel(panel) });
const application = (name: string, ...ids: string[]) => ({ label: `Ouvrir ${name}`, iconName: 'go-next-symbolic', activate: () => {
  if (!activateApp(...ids)) Main.notify(name, 'Cette application n’est pas installée.');
} });

/** In a menu, a widget has no background, no border and no shadow: the ones of the menu are enough. */
const BARE = { 'background-style': 'transparent', border: false, shadow: 'none' };

/** The widgets write in white: over the menu of a light theme, their texts and their icons turn dark. */
function readableOn(menu: PopupMenu.PopupMenu, actor: St.Widget, scope: ResourceScope): void {
  const node = menu.box.get_theme_node();
  const [text, back] = [node.get_foreground_color(), node.get_background_color()];
  if (text.red + text.green + text.blue > 382) return;
  const view = new ViewScope(() => undefined);
  scope.add(() => view.dispose());
  adaptColors(actor, 'Contraste', BARE, view, { colorsUnder: async (areas) => areas.map(() => [back.red, back.green, back.blue] as const), watch: () => () => undefined });
}

/** What a widget shows: the details its manifest asks for, else its view of the desktop. The left click only shows. */
function detailsOf({ catalog, data, extension, factory }: DetailsDependencies, instance: WidgetInstance, monitor: Screen): Details | null {
  const manifest = catalog.entry(instance.widget)?.manifest;
  const list = (source: DetailSource) => (scope: ResourceScope) => {
    const rows = signal<readonly DetailRow[]>([]);
    source((next) => rows.set(next), scope);
    return createDetailList({ rows, icon: detailIcon(extension.dir) }) as Clutter.Actor;
  };
  switch (manifest?.details) {
    case 'system': return { actor: list(systemDetails(data.data)), header: { title: 'Moniteur système', iconName: 'utilities-system-monitor-symbolic',
      action: application('le Moniteur système', 'org.gnome.SystemMonitor.desktop', 'gnome-system-monitor.desktop') } };
    case 'disks': return { actor: list(diskDetails), header: { title: 'Disques', iconName: 'drive-harddisk-symbolic',
      action: application('l’Analyseur d’utilisation des disques', 'org.gnome.baobab.desktop') } };
    case 'batteries': return { actor: list(batteryDetails), header: { title: 'Batteries', iconName: 'battery-good-symbolic',
      action: settings('Paramètres d’alimentation', 'power') } };
    case 'network': return { actor: list(networkDetails), header: { title: 'Réseau', iconName: 'network-wireless-symbolic',
      action: settings('Paramètres réseau', 'network') } };
    case 'calendar': return { actor: (scope) => {
      const { calendar, dispose } = createMonthCalendar({ previousIcon: 'go-previous-symbolic', nextIcon: 'go-next-symbolic' });
      scope.add(dispose);
      return calendar.actor;
    } };
  }
  if (!manifest?.targets.includes('desktop')) return null;
  return { actor: (scope, menu) => {
    const view = factory.create({ ...instance, target: 'desktop', config: { ...instance.config, ...BARE } }, monitor as unknown as Record<string, unknown>, { screen: monitor, panel: true, launched: () => menu.close() });
    view?.actor.set_width(Math.max(WIDGET_PANEL_WIDTH, manifest.minimum?.width ?? 0));
    if (view) readableOn(menu, view.actor, scope);
    return view?.actor ?? null;
  } };
}

/**
 * Puts the details of a widget in the menu of its left click, in the bar and in the Dock; false when it has none. They
 * are made when the menu opens and released once it is closed, so that they cost nothing meanwhile.
 */
export function fillWidgetDetails(menu: PopupMenu.PopupMenu, deps: DetailsDependencies, instance: WidgetInstance, monitor: Screen): boolean {
  const details = detailsOf(deps, instance, monitor);
  if (!details) return false;
  menu.actor.add_style_class_name('g-os-menu-details');
  if (details.header) menu.addMenuItem(createMenuHeader(TOOLKIT, details.header).item);
  // Not a section of the menu: an empty one keeps the menu from opening.
  const content = new St.Bin({ style_class: 'g-os-details-frame', x_expand: true });
  menu.box.add_child(content);
  let scope: ResourceScope | null = null;
  const clear = () => {
    scope?.dispose();
    scope = null;
  };
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (!open || scope) return;
    scope = new ResourceScope();
    content.set_child(details.actor(scope, menu));
    settleChildStyles(menu.box);
  });
  // Once it has faded away.
  menu.connect('menu-closed', () => {
    if (menu.isOpen) return;
    clear();
    content.destroy_all_children();
  });
  menu.connect('destroy', clear);
  return true;
}

/** Opens the details of a top bar widget in a menu of the bar, at a click or with the keyboard. */
export function attachWidgetDetails(bar: PanelBar, item: St.Widget & { menu?: PopupMenu.PopupMenu }, instance: WidgetInstance): void {
  const menu = new PopupMenu.PopupMenu(item, 0.5, St.Side.TOP);
  applyNativeMenuTheme(menu, 'g-os-popup');
  if (!fillWidgetDetails(menu, bar.deps, instance, bar.screen)) {
    menu.destroy();
    return;
  }
  item.menu = menu;
  ownPopupMenu({ source: item, menu, uiGroup: Main.uiGroup, menuManager: Main.panel.menuManager, closeOnDestroy: true });

  item.add_style_class_name('g-os-topbar-widget');
  item.track_hover = true;
  item.can_focus = true;
  item.accessible_name = bar.deps.catalog.entry(instance.widget)!.manifest.name;
  const click = new Clutter.ClickGesture({ required_button: Clutter.BUTTON_PRIMARY });
  click.connect('recognize', () => menu.toggle());
  item.add_action(click);
  item.connect('key-press-event', (_item: unknown, event: Clutter.Event) => {
    if (![Clutter.KEY_Return, Clutter.KEY_KP_Enter, Clutter.KEY_space].includes(event.get_key_symbol())) return Clutter.EVENT_PROPAGATE;
    menu.toggle();
    return Clutter.EVENT_STOP;
  });
}
