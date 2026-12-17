import GLib from 'gi://GLib';
import GdkPixbuf from 'gi://GdkPixbuf?version=2.0';
import Clutter from 'gi://Clutter';
import { createStatusNotifierPixbuf } from './status-notifier.ts';
import { StatusNotifierMenu } from './status-notifier-menu.ts';
import { trayLayoutIds } from '../models/panel-layout.ts';
import { addButton } from './buttons.ts';
import { attachLayoutItem, reloadLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';
import { gioIcon } from 'gnome-extension-framework/ui';

const hasMenu = (item: any) => item.properties.Menu && item.properties.Menu !== '/';

/**
 * One button per application indicator (StatusNotifierItem). Each icon is an item of the bar layout of its own:
 * placed, saved and dragged like the others. The bar is laid out again only when an icon appears, leaves or
 * changes identity, not when its tooltip or state changes.
 */
export function syncTrayItems(bar: PanelBar): void {
  if (!bar.zones) return;
  const host = bar.deps.tray.host;
  // An item is shown once its properties are loaded: the name it gives itself lets its icon find its place.
  const items = (host?.visibleItems() ?? []).filter((item: any) => item.proxy);
  const layoutIds = trayLayoutIds(items.map((item: any) => ({ ...item.properties, path: item.path })));
  const layoutIdOf = new Map(items.map((item: any, index: number) => [item.key, layoutIds[index]]));
  let changed = false;
  for (const [key, button] of bar.trayButtons) {
    if (layoutIdOf.get(key) === button._panelLayoutItemId) continue;
    button.statusMenuController?.destroy();
    bar.items.delete(button._panelLayoutItemId);
    // Destroying the button also releases its drag source and ends a drag of it.
    button.destroy();
    bar.trayButtons.delete(key);
    changed = true;
  }
  for (const [index, item] of items.entries()) {
    let button = bar.trayButtons.get(item.key);
    if (!button) {
      button = createTrayButton(bar, item);
      bar.trayButtons.set(item.key, button);
    }
    if (button.statusMenuController && button.statusMenuController.path !== item.properties.Menu) {
      button.statusMenuController.destroy();
      button.statusMenuController = null;
    }
    const properties = item.properties;
    const attention = properties.Status === 'NeedsAttention';
    const iconName = attention ? properties.AttentionIconName : properties.IconName;
    const pixmaps = attention ? properties.AttentionIconPixmap : properties.IconPixmap;
    const name = iconName || properties.Id || 'application-x-executable-symbolic';
    button.statusIcon.gicon = createStatusNotifierPixbuf(pixmaps, GdkPixbuf, GLib, bar.deps.cache as any) ?? gioIcon(name);
    button.accessible_name = properties.Title || properties.Id || 'Application indicator';
    const tooltip = properties.ToolTip;
    button.tooltip_text = Array.isArray(tooltip)
      ? [tooltip[2], tooltip[3]].filter(Boolean).join('\n') || button.accessible_name
      : button.accessible_name;
    button.visible = properties.Status !== 'Passive';
    if (!button._panelLayoutItemId) {
      bar.items.set(layoutIds[index]!, button);
      attachLayoutItem(bar, layoutIds[index]!, button);
      changed = true;
    }
  }
  if (changed) reloadLayout(bar);
}

function createTrayButton(bar: PanelBar, item: any): any {
  const host = bar.deps.tray.host;
  const button = addButton(bar, { iconName: 'application-x-executable-symbolic', styleClass: 'g-os-status-notifier-button' });
  button.statusIcon = button.panelIcon;
  button.y_align = Clutter.ActorAlign.CENTER;
  button.statusIcon.y_align = Clutter.ActorAlign.CENTER;
  const activate = (method: string) => {
    const [x, y] = button.get_transformed_position().map(Math.round);
    host.activate(item, method, x, y);
  };
  const toggleMenu = () => {
    button.statusMenuController ??= new StatusNotifierMenu(button, item);
    button.statusMenuController.toggle();
  };
  button.connect('clicked', () => (hasMenu(item) ? toggleMenu() : activate('Activate')));
  button.connect('popup-menu', () => (hasMenu(item) ? toggleMenu() : activate('ContextMenu')));
  button.connect('button-press-event', (_actor: unknown, event: Clutter.Event) => {
    if (event.get_button() !== 3) return Clutter.EVENT_PROPAGATE;
    if (hasMenu(item)) toggleMenu();
    else activate('ContextMenu');
    return Clutter.EVENT_STOP;
  });
  button.connect('scroll-event', (_actor: unknown, event: Clutter.Event) => {
    const direction = event.get_scroll_direction();
    const delta = direction === Clutter.ScrollDirection.UP ? 1 : direction === Clutter.ScrollDirection.DOWN ? -1 : 0;
    if (delta) host.activate(item, 'Scroll', 0, 0, delta, 'vertical');
    return Clutter.EVENT_STOP;
  });
  button.connect('destroy', () => button.statusMenuController?.destroy());
  return button;
}
