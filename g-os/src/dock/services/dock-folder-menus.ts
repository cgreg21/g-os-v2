import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {registerShadowDragSource} from 'gnome-extension-framework/ui';
import {FOLDER_VIEWS, folderViewOptions, isBareView, NEWEST_FIRST, resolveView, storedView, type FolderView} from '../../common/models/folder-views.ts';
import {settleChildStyles, whileHidden} from '../../common/services/child-styles.ts';
import { folderBatches } from 'gnome-extension-framework/runtime';
import {isImage} from './cover-flow.ts';
import {addFolderItemBadge, syncFolderItemBadges} from './dock-folder-items.ts';
import {WAIT, type PileRow} from './dock-pile.ts';
import {setNotificationBadgeCount} from './notification-badge.ts';
import {isAppRunning} from './running-dot.ts';

type DockFolderEntry = {name: string; uri: string; isDirectory: boolean; icon: Gio.Icon;
    size: number; modified: number};

// Folder listings change outside the extension, so keep this cache deliberately short-lived.
const DOCK_FOLDER_CACHE_TTL_MS = 2000;
/** The views in rows: the windows of an application show beside them, and over the others. */
const BESIDE: ReadonlySet<FolderView> = new Set(['pile', 'eventail', 'liste']);
const OPEN_FOLDER = 'Ouvrir le dossier';

export function withDockFolderMenus(Base) {
    return class extends Base {
        /** The menu of a folder of files, made once. */
        _dockFolderMenu(screen, button, folder) {
            if (!button.folderMenu) {
                let request: any = null;
                let disposed = false;
                button.folderMenu = this._createShortcutMenu(screen, button, {
                    onOpen: menu => {
                        request?.cancel();
                        this._renderDockFolderMenu(menu, folder, [], screen, 'Chargement…', WAIT);
                        const token = new Gio.Cancellable();
                        request = token;
                        const show = (files, message?: string) => {
                            if (!disposed && request === token && !token.is_cancelled() && menu.isOpen)
                                this._renderDockFolderMenu(menu, folder, files, screen, message);
                        };
                        this._readDockFolderContents(folder, token).then(files => show(files), () => show([], 'Dossier indisponible'));
                    },
                    onClose: () => {
                        request?.cancel();
                        request = null;
                    },
                    onDestroy: () => {
                        disposed = true;
                        request?.cancel();
                        request = null;
                    },
                });
            }
            return button.folderMenu;
        }

        _openFolder(folder) {
            this._openLocation(folder.sourceUri ?? folder.get_uri());
        }

        _addOpenFolderAction(menu, folder) {
            menu.addAction(folder.openLabel ?? OPEN_FOLDER, () => this._openFolder(folder));
        }

        _sortDockFolderFiles(files, order) {
            const criterion = Math.floor(order / 2);
            const direction = order % 2 === 0 ? 1 : -1;
            return [...files].sort((first, second) => {
                const directories = Number(Boolean(second.isDirectory)) - Number(Boolean(first.isDirectory));
                const difference = criterion === 1 ? (first.size ?? 0) - (second.size ?? 0)
                    : criterion === 2 ? (first.modified ?? 0) - (second.modified ?? 0)
                    : first.name.localeCompare(second.name);
                return directories || direction * (difference || first.name.localeCompare(second.name) ||
                    (first.uri ?? '').localeCompare(second.uri ?? ''));
            });
        }

        /** The view of a folder that shows `files`, and its options. */
        _dockFolderView(folder, files, screen): {view: FolderView; options: Record<string, number>} {
            const chosen = storedView(folder.view ?? this._settings.get_value('dock-folder-views').deep_unpack()[folder.get_uri()]);
            const {key} = FOLDER_VIEWS[chosen >= 0 ? chosen : this._settings.get_int('dock-folder-view')] ?? FOLDER_VIEWS[1]!;
            const optionsOf = (view: FolderView) => folderViewOptions(this._settings, view, this._folderOptionsKey(folder));
            const {limit} = optionsOf('automatique');
            const view = resolveView(key, {apps: Boolean(folder.open), items: files.length, images: files.filter(isImage).length, side: screen.position !== 0, limit});
            const options = optionsOf(view);
            // The automatic view shows a pile because everything is in it.
            if (key === 'automatique' && view === 'pile')
                options['max-files'] = limit;
            return {view, options};
        }

        _folderOptionsKey(folder): string {
            return folder.open ? folder.get_uri() : `folder:${folder.get_uri()}`;
        }

        /** Fills the popup of a folder: its items, then a message if there is one. A pile only shows its text after `delay`. */
        _renderDockFolderMenu(menu, folder, files, screen, message = files.length ? '' : 'Dossier vide', delay = 0) {
            menu.removeAll();
            const shown = this._dockFolderView(folder, files, screen);
            const fill = () => {
                this._fillDockFolderMenu(menu, folder, files, screen, shown, message, delay);
                settleChildStyles(menu.box);
            };
            // The bare views measure what they show.
            if (isBareView(shown.view))
                fill();
            else
                whileHidden(menu.box, fill);
        }

        _fillDockFolderMenu(menu, folder, files, screen, {view, options}: {view: FolderView; options: Record<string, number>}, message, delay) {
            if (!folder.open && !folder.preserveOrder)
                files = this._sortDockFolderFiles(files, view === 'date' ? NEWEST_FIRST : options['sort-order']);
            menu.folderView = view;
            if (isBareView(view)) {
                this._fillBareMenu(menu, folder, files, screen, options, message, delay);
                return;
            }
            this._clearDockPile(menu);
            if (this._hasOpenAction(folder))
                this._addOpenFolderAction(menu, folder);
            if (files.length > 0) {
                const add = {grille: this._addFolderGrid, liste: this._addFolderList, galerie: this._addFolderGallery, date: this._addFolderDates,
                    coverflow: this._addCoverFlow}[view];
                add.call(this, menu, folder, files, screen, options);
            }
            if (message)
                menu.addMenuItem(new PopupMenu.PopupMenuItem(message, {reactive: false, can_focus: false}));
        }

        /** The pile, the fan and the arc. Applications that a fan or an arc has no room for are in a view that scrolls. */
        _fillBareMenu(menu, folder, files, screen, options, message, delay) {
            const rows = this._pileRows(menu, folder, files, screen, options, message);
            if (menu.folderView === 'arc') {
                // A message has no icon to show.
                const items = rows.filter(row => row.open);
                const arc = this._dockArc(menu, screen, items.length, options, !folder.open);
                if (arc) {
                    this._renderDockArc(menu, screen, items, options, arc);
                    return;
                }
            }
            const capacity = menu.folderView === 'eventail' ? this._fanCapacity(screen, options) : 0;
            if (capacity >= rows.length || capacity > 0 && !folder.open) {
                this._renderDockFan(menu, screen, rows.slice(0, capacity), options);
                return;
            }
            // An arc has no option for the size of the names.
            menu.folderView = 'pile';
            const pile = {...folderViewOptions(this._settings, 'pile', this._folderOptionsKey(folder)), ...options};
            this._renderDockPile(menu, screen, rows, pile, delay);
        }

        /** A folder of files can be opened in Files; a folder of applications, or one that is not there, cannot. */
        _hasOpenAction(folder): boolean {
            return !folder.open && folder.sourceUri !== null;
        }

        _openFolderItem(menu, file) {
            menu.close();
            if (file.app) {
                file.app.activate();
                Main.overview.hide();
            } else {
                this._openLocation(file.uri);
            }
        }

        _pileRows(menu, folder, files, screen, options, message): PileRow[] {
            const rows: PileRow[] = (folder.open ? files : files.slice(0, options['max-files'])).map(file => ({
                name: file.name,
                icon: file.icon ?? (file.isDirectory ? 'folder' : 'text-x-generic'),
                open: () => this._openFolderItem(menu, file),
                running: isAppRunning(file.app),
                decorate: (button, icon, picture) => this._decorateFolderItem(button, icon, picture, file, folder, menu, screen),
            }));
            // An arc shows no name: this one must not look like the folders inside.
            if (this._hasOpenAction(folder))
                rows.unshift({name: folder.openLabel ?? OPEN_FOLDER, icon: menu.folderView === 'arc' ? 'folder-open-symbolic' : 'folder', open: () => { menu.close(); this._openFolder(folder); }});
            if (message)
                rows.push({name: message});
            if (folder.retry)
                rows.push({name: 'Réessayer', icon: 'view-refresh-symbolic', open: folder.retry});
            return rows;
        }

        /** What an item has in every view: an application shows its notifications, and can be dragged out of its folder. */
        _decorateFolderItem(button, icon, stack, file, folder, menu, screen) {
            button.folderEntryUri = file.uri;
            if (!file.app)
                return;
            addFolderItemBadge(button, stack, icon, file.app.get_id(), this._notificationCountsByApp(), this._dockBadgeStyle());
            this._attachFolderItemPreview(screen, button, file.app, menu, BESIDE.has(menu.folderView));
            registerShadowDragSource({
                controller: screen.interactionDnd,
                actor: button,
                St,
                Clutter,
                delegate: {
                    app: file.app,
                    folderId: folder.get_uri().slice('app-folder:'.length),
                    getDragActorSource: () => icon,
                },
                callbacks: {onBegin: () => menu.close()},
                lifecycle: screen.lifecycle,
            });
        }

        /** Refreshes the notification badges of the application folders and of the applications in opened folders. */
        _syncDockFolderBadges(counts: Map<string, number>) {
            for (const screen of this._screens) {
                for (const button of screen.dock?.get_children() ?? []) {
                    if (button.appFolderApps && button.notificationBadge) {
                        const total = button.appFolderApps.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0);
                        setNotificationBadgeCount(button.notificationBadge, total);
                    }
                    if (button.folderMenu?.actor)
                        syncFolderItemBadges(button.folderMenu.actor, counts);
                }
            }
        }

        async _readDockFolderContents(folder, cancellable): Promise<DockFolderEntry[]> {
            const cacheKey = `dock-folder-contents:${folder.get_uri()}`;
            const cached = this._cache?.get(cacheKey) as DockFolderEntry[] | undefined;
            if (cached !== undefined)
                return cached;

            const files: DockFolderEntry[] = [];
            const attributes = 'standard::name,standard::display-name,standard::type,standard::is-hidden,standard::icon,' +
                'standard::size,time::modified';
            for await (const batch of folderBatches(folder, attributes, cancellable)) {
                for (const info of batch) {
                    if (info.get_is_hidden())
                        continue;
                    files.push({
                        name: info.get_display_name(),
                        uri: folder.get_child(info.get_name()).get_uri(),
                        isDirectory: info.get_file_type() === Gio.FileType.DIRECTORY,
                        icon: info.get_icon()!,
                        size: info.get_size(),
                        modified: info.get_attribute_uint64('time::modified'),
                    });
                }
            }
            if (!cancellable.is_cancelled())
                this._cache?.set(cacheKey, files, DOCK_FOLDER_CACHE_TTL_MS);
            return files;
        }

    };
}
