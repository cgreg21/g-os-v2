import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { effect } from 'gnome-extension-framework/runtime';
import type { LayoutService } from './layout-service.js';

/** Starts or ends the mode in which the elements of the bar, of the Dock and of the desktop are moved, and says so. */
export function toggleLayoutEditing(layout: LayoutService): void {
  const editing = !layout.editing.get();
  layout.setEditing(editing);
  Main.notify(editing ? 'Modification de la disposition activée' : 'Disposition verrouillée',
    editing ? 'Déplacez les éléments de la barre, du Dock et du bureau ; les widgets verrouillés restent fixes.'
      : 'Activez « Modifier la disposition » pour déplacer les éléments.');
}

/** Adds "Modifier la disposition" to the menu of a surface: the bar, the Dock or the desktop. */
export function appendLayoutAction(menu: PopupMenu.PopupMenu, layout: LayoutService): PopupMenu.PopupBaseMenuItem {
  const item = menu.addAction('', () => toggleLayoutEditing(layout)) as PopupMenu.PopupMenuItem;
  const following = effect(() => {
    item.label.text = layout.editing.get() ? 'Terminer la modification' : 'Modifier la disposition';
  });
  item.connect('destroy', () => following.destroy());
  return item;
}
