import GLib from 'gi://GLib';
import type Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { errorMessage } from 'gnome-extension-framework/runtime';
import { sameSettings, type Profile } from '../models/profile.ts';
import { applySettings, currentSettings, ProfileStore } from './profile-store.ts';

/** Applied once the menu is closed: a profile may rebuild the bar, and the menu with it. */
function applyLater(settings: Gio.Settings, profile: Profile): void {
  GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
    try {
      applySettings(settings, profile.settings);
    } catch (error) {
      Main.notifyError('Profil non appliqué', errorMessage(error));
    }
    return GLib.SOURCE_REMOVE;
  });
}

/** Adds the "Profils" submenu, hidden without any profile. Returns the function that reads the profiles again. */
export function appendProfileMenu(menu: PopupMenu.PopupMenu, settings: Gio.Settings): () => void {
  const store = new ProfileStore();
  const item = new PopupMenu.PopupSubMenuMenuItem('Profils', true);
  item.icon!.icon_name = 'user-bookmarks-symbolic';
  menu.addMenuItem(item);
  return () => {
    const profiles = store.list();
    item.visible = profiles.length > 0;
    item.menu.removeAll();
    const current = profiles.length > 0 ? currentSettings(settings) : {};
    for (const profile of profiles) {
      const active = sameSettings(profile.settings, current);
      const choice = item.menu.addAction(profile.name, () => applyLater(settings, profile));
      choice.setOrnament(active ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
    }
  };
}
