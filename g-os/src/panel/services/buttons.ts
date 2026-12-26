import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { rehearseMenu } from '../../common/services/menu-rehearsal.ts';
import { applyPanelButtonMetrics } from '../models/panel-button-metrics.ts';
import { setIconShadow } from '../../common/services/icon-shadow.ts';
import { createPanelButton, createPanelMenuButton, type PanelButtonOptions } from '../components/panel-button.ts';
import { applyNativeMenuTheme } from '../models/menu-theme.ts';
import { alignMenuRows } from '../models/menu-rows.ts';
import type { PanelBar } from './panel-bar.ts';

/** A panel button sized with the other buttons of the bar. */
export function addButton(bar: PanelBar, options: PanelButtonOptions): any {
  const button = createPanelButton(options);
  bar.sized.add(button);
  button.connect('destroy', () => bar.sized.delete(button));
  if (bar.metrics) applyPanelButtonMetrics(button, bar.metrics);
  setIconShadow(button.panelIcon, bar.deps.settings.bool('panel-icons-shadow'));
  return button;
}

/** A panel button with its own popup menu, registered with the Shell menu manager for the life of the bar. */
export function addMenuButton(bar: PanelBar, options: Parameters<typeof createPanelMenuButton>[1], ...styleClasses: string[]): any {
  const button = createPanelMenuButton(Main.uiGroup, options);
  applyNativeMenuTheme(button.menu, 'g-os-popup', ...styleClasses);
  bar.trackMenu(button.menu);
  bar.sized.add(button.container);
  button.container.connect('destroy', () => bar.sized.delete(button.container));
  setIconShadow(button.panelIcon, bar.deps.settings.bool('panel-icons-shadow'));
  alignRowsOnOpen(button.menu);
  return button;
}

/** A popup menu under `source`, themed and registered with the Shell menu manager for the life of the bar. */
export function addPopupMenu(bar: PanelBar, source: Clutter.Actor, ...styleClasses: string[]): PopupMenu.PopupMenu {
  const menu = new PopupMenu.PopupMenu(source, 0.5, St.Side.TOP);
  applyNativeMenuTheme(menu, 'g-os-popup', ...styleClasses);
  Main.uiGroup.add_child(menu.actor);
  menu.actor.hide();
  bar.scope.add(() => menu.destroy());
  bar.trackMenu(menu);
  alignRowsOnOpen(menu);
  return menu;
}

export function alignRowsOnOpen(menu: PopupMenu.PopupMenu): void {
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (open) alignMenuRows(menu.box, Clutter);
  });
  rehearseMenu(menu, (ready) => {
    alignMenuRows(menu.box, Clutter);
    ready();
    return () => undefined;
  });
}
