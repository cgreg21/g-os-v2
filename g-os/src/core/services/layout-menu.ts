import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { effect } from 'gnome-extension-framework/runtime';
import type { LayoutService } from './layout-service.js';

/**
 * Adds the "Disposition" section to a menu: the "Modifier la disposition" switch. Used by the panel, Dock
 * and desktop menus. Returns the function that removes the section.
 */
export function appendLayoutActions(menu: PopupMenu.PopupMenu, layout: LayoutService): () => void {
  const separator = new PopupMenu.PopupSeparatorMenuItem('Disposition');
  menu.addMenuItem(separator);
  const toggle = new PopupMenu.PopupSwitchMenuItem('Modifier la disposition', layout.editing.get());
  menu.addMenuItem(toggle);
  const signal = toggle.connect('toggled', (_item: unknown, checked: boolean) => {
    if (layout.editing.get() === checked) return;
    layout.setEditing(checked);
    Main.notify(checked ? 'Modification de la disposition activée' : 'Disposition verrouillée',
      checked ? 'Déplacez les éléments de la barre, du Dock et du bureau ; les widgets verrouillés restent fixes.'
        : 'Activez « Modifier la disposition » pour déplacer les éléments.');
  });
  const stopEffect = effect(() => {
    toggle.setToggleState(layout.editing.get());
  });
  const live = new Set<{ destroy(): void; connect(signal: string, callback: () => void): number }>([separator, toggle] as any);
  for (const item of live) item.connect('destroy', () => live.delete(item));
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    stopEffect();
    if (live.has(toggle as any)) toggle.disconnect(signal);
  };
  // When the menu goes, or removeAll() of a menu rebuilt on open destroys the items, the menu destroys them
  // itself: only stop following the layout mode, so that no item is destroyed while the menu walks its list.
  menu.connect('destroy', stop);
  toggle.connect('destroy', stop);
  return () => {
    stop();
    for (const item of [...live]) item.destroy();
  };
}
