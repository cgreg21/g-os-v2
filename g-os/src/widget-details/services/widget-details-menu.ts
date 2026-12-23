import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ownPopupMenu, ResourceScope, signal } from 'gnome-extension-framework/runtime';
import { gioIcon } from 'gnome-extension-framework/ui';
import { activateApp, lookupApp, openSettingsPanel } from '../../core/services/apps.ts';
import { createMonthCalendar } from '../../panel/components/month-calendar.ts';
import { addMenuFooter } from '../../panel/models/menu-layout.ts';
import { applyNativeMenuTheme } from '../../panel/models/menu-theme.ts';
import type { PanelBar } from '../../panel/services/panel-bar.ts';
import type { WidgetInstance } from '../../widget-system/models/instances.ts';
import { createDetailList } from '../components/detail-list.ts';
import type { DetailRow } from '../models/detail-rows.ts';
import { batteryDetails, networkDetails, systemDetails, type DetailSource } from './detail-sources.ts';
import { diskDetails } from './disk-details.ts';

const TOOLKIT = { St, Clutter, PopupMenu };
/** The icons the themes do not have. */
const OWN_ICONS: ReadonlySet<string> = new Set(['cpu-symbolic', 'ram-symbolic']);

/** The width of the view of a widget: the one of the lines of details. */
const VIEW_WIDTH = 288;

interface Details {
  readonly actor: (scope: ResourceScope) => Clutter.Actor | null;
  readonly footer: readonly [label: string, activate: () => void];
}

function openApp(name: string, ...ids: string[]): void {
  if (!activateApp(...ids)) Main.notify(name, 'Cette application n’est pas installée.');
}

/** What a widget shows: the details its manifest asks for, else its view of the desktop. */
function detailsOf(bar: PanelBar, instance: WidgetInstance): Details | null {
  const { catalog, data, extension, factory, manager } = bar.deps;
  const manifest = catalog.entry(instance.widget)?.manifest;
  const icon = (name: string) => (OWN_ICONS.has(name) ? new Gio.FileIcon({ file: extension.dir.get_child('icons').get_child(`${name}.svg`) })
    : lookupApp(name)?.get_icon() ?? gioIcon(name));
  const list = (source: DetailSource) => (scope: ResourceScope) => {
    const rows = signal<readonly DetailRow[]>([]);
    source((next) => rows.set(next), scope);
    return createDetailList({ rows, icon }) as Clutter.Actor;
  };
  const configure = ['Configurer ce widget', () => manager.open('topbar', bar.screen.id, instance.id)] as const;
  switch (manifest?.details) {
    case 'system': return { actor: list(systemDetails(data.data)), footer: ['Ouvrir le Moniteur système',
      () => openApp('Moniteur système', 'org.gnome.SystemMonitor.desktop', 'gnome-system-monitor.desktop')] };
    case 'disks': return { actor: list(diskDetails), footer: ['Voir ce qui prend de la place',
      () => openApp('Analyseur d’utilisation des disques', 'org.gnome.baobab.desktop')] };
    case 'batteries': return { actor: list(batteryDetails), footer: ['Paramètres d’alimentation', () => openSettingsPanel('power')] };
    case 'network': return { actor: list(networkDetails), footer: ['Paramètres réseau', () => openSettingsPanel('network')] };
    case 'calendar': return { footer: configure, actor: (scope) => {
      const { calendar, dispose } = createMonthCalendar({ previousIcon: 'go-previous-symbolic', nextIcon: 'go-next-symbolic' });
      scope.add(dispose);
      return calendar.actor;
    } };
  }
  if (!manifest?.targets.includes('desktop')) return null;
  return { footer: configure, actor: () => {
    const view = factory.create({ ...instance, target: 'desktop' }, bar.screen as unknown as Record<string, unknown>, { screen: bar.screen, panel: true });
    view?.actor.set_width(Math.max(VIEW_WIDTH, manifest.minimum?.width ?? 0));
    return view?.actor ?? null;
  } };
}

/**
 * Opens the details of a top bar widget in a menu of the bar, at a click or with the keyboard. They are made when it
 * opens and released once it is closed, so that they cost nothing meanwhile.
 */
export function attachWidgetDetails(bar: PanelBar, item: St.Widget & { menu?: PopupMenu.PopupMenu }, instance: WidgetInstance): void {
  const details = detailsOf(bar, instance);
  if (!details) return;
  const menu = item.menu = new PopupMenu.PopupMenu(item, 0.5, St.Side.TOP);
  applyNativeMenuTheme(menu, 'g-os-popup', 'g-os-menu-details');
  const content = new PopupMenu.PopupMenuSection();
  menu.addMenuItem(content);
  addMenuFooter(menu, TOOLKIT, ...details.footer);
  let scope: ResourceScope | null = null;
  const clear = () => {
    scope?.dispose();
    scope = null;
  };
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (!open || scope) return;
    scope = new ResourceScope();
    const actor = details.actor(scope);
    if (!actor) return;
    // Not in a menu item: the themes dim the ones that are not to be chosen.
    content.box.add_child(new St.Bin({ style_class: 'g-os-details-frame', child: actor }));
  });
  // Once it has faded away.
  menu.connect('menu-closed', () => {
    if (menu.isOpen) return;
    clear();
    content.box.destroy_all_children();
  });
  ownPopupMenu({ source: item, menu, uiGroup: Main.uiGroup, menuManager: Main.panel.menuManager, closeOnDestroy: true, onDestroy: clear });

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
