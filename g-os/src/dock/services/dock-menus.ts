import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import {errorMessage} from 'gnome-extension-framework/runtime';
import {DockItem} from '../models/dock-item.ts';
import {ownPopupMenu} from 'gnome-extension-framework/runtime';
import {appendCustomizationActions} from 'gnome-extension-framework/ui';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {disconnect} from 'gnome-extension-framework/runtime';
import {createMenuAnchor} from 'gnome-extension-framework/ui';

export function withDockMenus(Base) {
    return class extends Base {
        _createShortcutMenu(screen, button, {onOpen, onClose = () => {}, onDestroy = () => {}}) {
            const menu = new PopupMenu.PopupMenu(button, 0.5,
                screen.position === 0 ? St.Side.BOTTOM : screen.popupSide) as PopupMenu.PopupMenu & {
                    _dockPositionAnchor?: St.Widget;
                    _arrowAlignment: number;
                };
            const cleanup = new ResourceScope();
            if (screen.position === 0 && screen.magnificationBackground) {
                const anchor = createMenuAnchor();
                Main.uiGroup.add_child(anchor);
                menu._dockPositionAnchor = anchor;
                cleanup.add(() => anchor.destroy());
                const updateAnchor = () => {
                    if (!menu.isOpen || !button.mapped || !screen.magnificationBackground.mapped)
                        return;
                    const [x] = button.get_transformed_position();
                    const [width] = button.get_transformed_size();
                    const [, y] = screen.magnificationBackground.get_transformed_position();
                    const gap = 8 * St.ThemeContext.get_for_stage(global.stage).scale_factor;
                    const [valid, localX, localY] = Main.uiGroup.transform_stage_point(x, y - gap);
                    if (!valid || ![localX, localY, width].every(Number.isFinite))
                        return;
                    anchor.set_position(localX, localY);
                    anchor.set_size(Math.max(1, width), 1);
                    menu._boxPointer.setPosition(anchor, menu._arrowAlignment);
                };
                for (const actor of [button, screen.magnificationBackground]) {
                    for (const property of ['allocation', 'translation-x', 'translation-y', 'scale-x', 'scale-y'])
                        cleanup.add(disconnect(actor, actor.connect(`notify::${property}`, updateAnchor)));
                }
                const open = menu.open.bind(menu);
                menu.open = (...args) => {
                    const result = open(...args);
                    updateAnchor();
                    return result;
                };
            }
            menu.actor.add_style_class_name('g-os-popup');
            menu.addMenuItem(new PopupMenu.PopupMenuItem('Chargement...', {reactive: false, can_focus: false}));
            screen.shortcutMenus.push(menu);
            DockItem.for(button, screen).setContextMenu(menu);
            let disposed = false;
            menu.connect('open-state-changed', (actor, open) => {
                if (disposed)
                    return;
                if (open) {
                    screen.tooltip.hide();
                    this._revealDock(screen);
                    onOpen(menu);
                } else {
                    onClose();
                    this._finishDockMenu(screen);
                    this._queueDockHide(screen);
                }
            });
            DockItem.for(button, screen).setContextMenu(menu).bindContextMenu(menu, Clutter);
            ownPopupMenu({
                source: button, menu, uiGroup: Main.uiGroup, menuManager: Main.panel.menuManager,
                onDestroy: () => {
                    disposed = true;
                    cleanup.dispose();
                    onDestroy();
                },
            });
            return menu;
        }

        _attachLaunchpadMenu(screen, button) {
            const actions = SystemActions.getDefault();
            this._createShortcutMenu(screen, button, {onOpen: menu => {
                menu.removeAll();
                const addSystemAction = (label, available, activate) => {
                    const item = menu.addAction(label, () => {
                        if (actions[available])
                            actions[activate]();
                    });
                    item.setSensitive(Boolean(actions[available]));
                };

                addSystemAction('Redémarrer', 'canRestart', 'activateRestart');
                addSystemAction('Éteindre', 'canPowerOff', 'activatePowerOff');
                addSystemAction('Se déconnecter', 'canLogout', 'activateLogout');
                menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                appendCustomizationActions(menu, {
                    configure: {label: 'Préférences G-Os', activate: () => this.openPreferences()},
                });
                menu.addAction('Gestion des widgets du Dock', () => this._openWidgetManager('dock',
                    screen.monitor.connector || `monitor-${screen.monitor.index}`));
                this._appendLayoutActions?.(menu);
                const settings = menu.addAction('Paramètres système', () => {
                    const app = this._appSystem.lookup_app('org.gnome.Settings.desktop');
                    if (app) {
                        Main.overview.hide();
                        app.activate();
                    }
                });
                settings.setSensitive(Boolean(this._appSystem.lookup_app('org.gnome.Settings.desktop')));
                menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                addSystemAction('Verrouiller la session', 'canLockScreen', 'activateLockScreen');
                addSystemAction('Suspendre', 'canSuspend', 'activateSuspend');
            }});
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
            const enumerate = directory => new Promise<Gio.FileEnumerator>((resolve, reject) => {
                directory.enumerate_children_async('standard::name,standard::type', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
                    GLib.PRIORITY_DEFAULT, null, (file, result) => {
                        try { resolve(file.enumerate_children_finish(result)); } catch (error) { reject(error); }
                    });
            });
            const nextFiles = enumerator => new Promise<Gio.FileInfo[]>((resolve, reject) => {
                enumerator.next_files_async(100, GLib.PRIORITY_DEFAULT, null, (file, result) => {
                    try { resolve(file.next_files_finish(result)); } catch (error) { reject(error); }
                });
            });
            const close = enumerator => new Promise<boolean>((resolve, reject) => {
                enumerator.close_async(GLib.PRIORITY_DEFAULT, null, (file, result) => {
                    try { resolve(file.close_finish(result)); } catch (error) { reject(error); }
                });
            });
            const remove = file => new Promise<boolean>((resolve, reject) => {
                file.delete_async(GLib.PRIORITY_DEFAULT, null, (entry, result) => {
                    try { resolve(entry.delete_finish(result)); } catch (error) { reject(error); }
                });
            });
            const emptyDirectory = async directory => {
                const enumerator = await enumerate(directory);
                try {
                    while (true) {
                        const entries = await nextFiles(enumerator);
                        if (entries.length === 0)
                            break;
                        for (const info of entries) {
                            const entry = directory.get_child(info.get_name());
                            if (info.get_file_type() === Gio.FileType.DIRECTORY)
                                await emptyDirectory(entry);
                            await remove(entry);
                        }
                    }
                } finally {
                    await close(enumerator);
                }
            };
            try {
                await emptyDirectory(this._trashFile ?? Gio.File.new_for_uri('trash:///'));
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
