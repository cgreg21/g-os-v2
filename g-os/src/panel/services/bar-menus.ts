import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { bindContextMenu, errorMessage, ownPopupMenu } from 'gnome-extension-framework/runtime';
import { createMenuAnchor } from 'gnome-extension-framework/ui';
import { appendLayoutAction } from '../../core/services/layout-menu.ts';
import { isWidgetLayoutId, resetPanelLayoutEntry, widgetLayoutId } from '../models/panel-layout.ts';
import { ARROW, foldableIds, placeByArrow } from '../models/panel-fold.ts';
import { loadLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';

/** The right-click menus of the bar: each one only holds what concerns the thing under the pointer. */
function createContextMenu(source: Clutter.Actor): PopupMenu.PopupMenu {
  const menu = new PopupMenu.PopupMenu(source, 0.5, St.Side.TOP);
  menu.actor.add_style_class_name('g-os-popup');
  return menu;
}

const attempt = (callback: () => void) => () => {
  try {
    callback();
  } catch (error) {
    Main.notifyError('Personnalisation impossible', errorMessage(error));
  }
};

/** Right click on an element: a widget is configured or removed, another element is hidden or put back in its place. */
export function attachItemMenu(bar: PanelBar, id: string, actor: any): void {
  const menu = createContextMenu(actor);
  if (isWidgetLayoutId(id)) appendWidgetActions(bar, menu, id.slice('widget-'.length));
  else appendItemActions(bar, menu, id);
  if (menu.isEmpty()) {
    menu.destroy();
    return;
  }
  actor.reactive = true;
  const unbind = bindContextMenu({ actor, menu, Clutter, keyboard: false } as any);
  ownPopupMenu({ source: actor, menu, uiGroup: Main.uiGroup, menuManager: Main.panel.menuManager, onDestroy: unbind } as any);
}

function appendWidgetActions(bar: PanelBar, menu: PopupMenu.PopupMenu, instanceId: string): void {
  menu.addAction('Configurer ce widget', () => bar.deps.manager.open('topbar', bar.screen.id, instanceId));
  appendFoldAction(bar, menu, widgetLayoutId(instanceId));
  menu.addAction('Retirer ce widget', attempt(() => {
    if (!bar.deps.instances.remove(instanceId)) throw new Error('Impossible de retirer ce widget');
  }));
}

function appendItemActions(bar: PanelBar, menu: PopupMenu.PopupMenu, id: string): void {
  const raw = bar.deps.settings.settings;
  appendFoldAction(bar, menu, id);
  if (raw.is_writable('panel-layout')) {
    const usual = () => resetPanelLayoutEntry(loadLayout(bar), id);
    const reset = menu.addAction('Remettre à sa place', attempt(() => {
      if (!raw.set_strv('panel-layout', usual())) throw new Error('Impossible de restaurer la position');
    }));
    menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
      if (open) reset.visible = usual().join() !== loadLayout(bar).join();
      return undefined;
    });
  }
  menu.addAction('Préférences de la barre', () => bar.deps.extension.openPreferences());
}

/** Puts the item before the arrow of the bar, which folds it, or after it. */
function appendFoldAction(bar: PanelBar, menu: PopupMenu.PopupMenu, id: string): void {
  const raw = bar.deps.settings.settings;
  if (id === ARROW || !raw.is_writable('panel-layout')) return;
  const folded = () => foldableIds(loadLayout(bar)).includes(id);
  const place = (fold: boolean) => attempt(() => {
    if (!raw.set_strv('panel-layout', placeByArrow(loadLayout(bar), [id], fold))) throw new Error('Impossible de déplacer cet élément');
    if (fold && raw.is_writable('panel-collapsed')) raw.set_boolean('panel-collapsed', true);
  });
  const hide = menu.addAction('Replier derrière la flèche', place(true));
  const keep = menu.addAction('Toujours afficher', place(false));
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (open) {
      hide.visible = !folded();
      keep.visible = folded();
    }
    return undefined;
  });
}

/** Right click on an empty part of the bar: what concerns the bar as a whole. */
export function attachBarMenu(bar: PanelBar, zone: St.Widget): void {
  const { extension, layout, manager } = bar.deps;
  const anchor = createMenuAnchor();
  zone.add_child(anchor);
  const menu = createContextMenu(anchor);
  menu.addAction('Ajouter un widget à la barre…', () => manager.openGallery('topbar', bar.screen.id));
  appendLayoutAction(menu, layout);
  menu.addAction('Préférences de la barre', () => extension.openPreferences());
  ownPopupMenu({ source: zone, menu, uiGroup: Main.uiGroup, menuManager: Main.panel.menuManager } as any);
  const click = new Clutter.ClickGesture({ required_button: Clutter.BUTTON_SECONDARY, recognize_on_press: true });
  // The elements of the zone have a menu of their own.
  click.connect('may-recognize', () => global.stage.get_event_actor(click.get_point_event(0)!) === zone);
  click.connect('recognize', () => {
    const [x] = click.get_point_event(0)!.get_coords();
    const [left, top] = zone.get_transformed_position();
    anchor.set_position(x - left!, zone.height);
    void top;
    menu.open();
  });
  zone.add_action(click);
}
