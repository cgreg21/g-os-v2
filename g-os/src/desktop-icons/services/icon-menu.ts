import St from 'gi://St';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {errorMessage} from 'gnome-extension-framework/runtime';
import type {DesktopItem} from './items.ts';
import {copyDesktopItems, fileManagerCall, openDesktopItem, unmountDesktopItem} from './file-ops.ts';

/** What the menu needs from the desktop icons: file operations that refresh the icons or ask for a name. */
export interface IconMenuActions {
    paste(uri: string): void;
    newFolder(uri: string): void;
    rename(item: DesktopItem): void;
    trash(items: DesktopItem[]): void;
}

function addOpenWith(menu: PopupMenu.PopupMenu, item: DesktopItem): void {
    if (!item.contentType || item.isDirectory)
        return;
    for (const app of Gio.AppInfo.get_recommended_for_type(item.contentType)) {
        menu.addAction(`Ouvrir avec ${app.get_display_name()}`, () => {
            try { app.launch([Gio.File.new_for_uri(item.uri!)], global.create_app_launch_context(0, -1)); }
            catch (error) { Main.notifyError('Impossible d’ouvrir le fichier', errorMessage(error)); }
        });
    }
}

function addFileActions(menu: PopupMenu.PopupMenu, items: DesktopItem[], actions: IconMenuActions): void {
    const uris = items.map(item => item.uri!);
    const [single] = items;
    for (const [cut, title] of [[false, 'Copier'], [true, 'Couper']] as const) {
        menu.addAction(title, () => copyDesktopItems(items, cut))
            .setSensitive(!cut || items.every(item => item.category === 'folder' && item.canRename !== false));
    }
    if (items.length === 1 && (single.isDirectory || single.category === 'home' || single.mount)) {
        menu.addAction('Coller', () => actions.paste(single.uri!));
        menu.addAction('Nouveau dossier…', () => actions.newFolder(single.uri!));
    }
    menu.addAction('Afficher dans Fichiers', () => fileManagerCall('ShowItems', uris));
    if (items.length === 1 && single.category === 'folder')
        menu.addAction('Renommer…', () => actions.rename(single)).setSensitive(single.canRename !== false);
    if (items.every(item => item.category === 'folder'))
        menu.addAction('Mettre à la corbeille', () => actions.trash(items)).setSensitive(items.every(item => item.canTrash !== false));
    menu.addAction('Propriétés', () => fileManagerCall('ShowItemProperties', uris));
}

/** Builds and opens the right-click menu of the selected desktop icons, attached to `source`. */
export function openIconMenu(source: St.Widget, items: DesktopItem[], actions: IconMenuActions): PopupMenu.PopupMenu {
    const menu = new PopupMenu.PopupMenu(source, 0.5, St.Side.TOP);
    menu.actor.add_style_class_name('g-os-popup');
    Main.uiGroup.add_child(menu.actor);
    menu.actor.hide();
    Main.panel.menuManager.addMenu(menu);
    menu.addAction(items.length > 1 ? 'Ouvrir les éléments sélectionnés' : 'Ouvrir', () => {
        for (const item of items)
            openDesktopItem(item);
    });
    if (items.length === 1)
        addOpenWith(menu, items[0]);
    if (items.every(item => typeof item.uri === 'string'))
        addFileActions(menu, items, actions);
    const mount = items.length === 1 ? items[0].mount : undefined;
    if (mount?.can_eject())
        menu.addAction('Éjecter', () => unmountDesktopItem(mount, true));
    else if (mount?.can_unmount())
        menu.addAction(items[0].category === 'network' ? 'Déconnecter' : 'Démonter', () => unmountDesktopItem(mount, false));
    menu.open();
    return menu;
}

export function closeIconMenu(menu: PopupMenu.PopupMenu): void {
    Main.panel.menuManager.removeMenu(menu);
    if (!menu.actor.visible) {
        menu.destroy();
        return;
    }
    // It fades out first.
    menu.connect('menu-closed', () => menu.destroy());
    menu.close();
}
