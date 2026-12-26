import { conceal } from 'gnome-extension-framework/ui';
import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {errorMessage, ownPopupMenu, ResourceScope} from 'gnome-extension-framework/runtime';
import {DockItem} from '../models/dock-item.ts';
import {appendLayoutAction} from '../../core/services/layout-menu.ts';
import {anchorDockMenu} from './dock-menu-anchor.ts';
import {emptyTrash} from './empty-trash.ts';

export function withDockMenus(Base) {
    return class extends Base {
        /** A menu of an icon of the Dock: the one of its right click, unless it is not `contextual`. */
        _createShortcutMenu(screen, button, {onOpen, onClose = () => {}, onDestroy = () => {}, contextual = true}) {
            const menu = new PopupMenu.PopupMenu(button, 0.5,
                screen.position === 0 ? St.Side.BOTTOM : screen.popupSide) as PopupMenu.PopupMenu & {
                    _dockPositionAnchor?: St.Widget;
                    _arrowAlignment: number;
                    pileShown?: boolean;
                };
            const cleanup = new ResourceScope();
            anchorDockMenu(menu, screen, button, cleanup);
            menu.actor.add_style_class_name('g-os-popup');
            menu.addMenuItem(new PopupMenu.PopupMenuItem('Chargement…', {reactive: false, can_focus: false}));
            screen.shortcutMenus.push(menu);
            let disposed = false;
            menu.connect('open-state-changed', (actor, open) => {
                if (disposed)
                    return;
                if (open) {
                    conceal(screen.tooltip);
                    this._closeWindowPreviews(screen);
                    this._revealDock(screen);
                    onOpen(menu);
                } else {
                    menu.pileShown = false;
                    this._closeWindowPreviews(screen);
                    onClose();
                    this._finishDockMenu(screen);
                    this._queueDockHide(screen);
                }
            });
            if (contextual)
                DockItem.for(button, screen).setContextMenu(menu).bindContextMenu(menu, Clutter);
            // A manager of its own: a shared one opens this menu when the pointer passes over the icon while another is open.
            ownPopupMenu({
                source: button, menu, uiGroup: Main.uiGroup, menuManager: new PopupMenu.PopupMenuManager(Main.uiGroup),
                onDestroy: () => {
                    disposed = true;
                    cleanup.dispose();
                    onDestroy();
                },
            });
            return menu;
        }

        /** The menu of the Dock as a whole; the session and its power are in the top bar. */
        _attachLaunchpadMenu(screen, button) {
            const monitor = screen.monitor.connector || `monitor-${screen.monitor.index}`;
            const menu = this._createShortcutMenu(screen, button, {onOpen: () => {}});
            menu.removeAll();
            menu.addAction('Ajouter un widget au Dock…', () => this._manager.openGallery('dock', monitor));
            appendLayoutAction(menu, this._layout);
            menu.addAction('Préférences du Dock', () => this._deps.extension.openPreferences());
        }

        _attachTrashMenu(screen, button) {
            const menu = this._createShortcutMenu(screen, button, {onOpen: menu => {
                menu.removeAll();
                menu.addAction('Ouvrir la corbeille', () => this._openLocation('trash:///'));
                const empty = menu.addAction('Vider la corbeille', () => {
                    menu.close();
                    return this._emptyTrash();
                });
                empty.setSensitive(this._trashCount !== 0 && !this._trashEmptying);
            }});
            button.trashMenu = menu;
        }

        async _emptyTrash() {
            if (this._trashEmptying || this._trashCount === 0)
                return;
            this._trashEmptying = true;
            try {
                await emptyTrash(this._trashFile ?? Gio.File.new_for_uri('trash:///'));
                this._trashCount = 0;
                this._updateTrashButtons();
                this._refreshTrash();
            } catch (error) {
                Main.notifyError('Impossible de vider la corbeille', errorMessage(error));
            } finally {
                this._trashEmptying = false;
            }
        }

        _attachPlacesMenu(screen, button) {
            this._createShortcutMenu(screen, button, {onOpen: menu => {
                menu.removeAll();
                const home = Gio.File.new_for_path(GLib.get_home_dir()).get_uri();
                const seen = new Set([home]);
                menu.addAction('Dossier personnel', () => this._openLocation(home));
                const specialDirectories: [GLib.UserDirectory, string][] = [
                    [GLib.UserDirectory.DIRECTORY_DESKTOP, 'Bureau'],
                    [GLib.UserDirectory.DIRECTORY_DOWNLOAD, 'Téléchargements'],
                    [GLib.UserDirectory.DIRECTORY_DOCUMENTS, 'Documents'],
                    [GLib.UserDirectory.DIRECTORY_PICTURES, 'Images'],
                    [GLib.UserDirectory.DIRECTORY_MUSIC, 'Musique'],
                    [GLib.UserDirectory.DIRECTORY_VIDEOS, 'Vidéos'],
                ];
                for (const [directory, title] of specialDirectories) {
                    const path = GLib.get_user_special_dir(directory);
                    if (!path)
                        continue;
                    const uri = Gio.File.new_for_path(path).get_uri();
                    if (seen.has(uri))
                        continue;
                    seen.add(uri);
                    menu.addAction(title, () => this._openLocation(uri));
                }
            }});
        }

    };
}
