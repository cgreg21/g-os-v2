import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {registerShadowDragSource} from 'gnome-extension-framework/ui';
import {folderViewOptions} from '../../common/models/app-folders.ts';
import {settleChildStyles} from '../../common/services/child-styles.ts';
import { folderBatches } from 'gnome-extension-framework/runtime';
import {stackButtonContent} from '../components/button-stack.ts';
import {createDockFolderGrid, createDockFolderScroll} from '../components/dock-folder-grid.ts';
import {createDockFolderItem} from '../components/dock-folder-item.ts';
import {addFolderItemBadge, attachFolderItemHover, attachGridTooltip, syncFolderItemBadges} from './dock-folder-items.ts';
import {WAIT, type PileRow} from './dock-pile.ts';
import {setNotificationBadgeCount} from './notification-badge.ts';
import {addRunningDot, colorRunningDot, isAppRunning} from './running-dot.ts';

type DockFolderEntry = {name: string; uri: string; isDirectory: boolean; icon: Gio.Icon;
    size: number; modified: number};

// Folder listings change outside the extension, so keep this cache deliberately short-lived.
const DOCK_FOLDER_CACHE_TTL_MS = 2000;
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

        _isDockFolderStack(folder) {
            const view = folder.view ?? this._settings.get_value('dock-folder-views').deep_unpack()[folder.get_uri()];
            return (view === 0 || view === 1 ? view : this._settings.get_int('dock-folder-view')) === 0;
        }

        /** Fills the popup of a folder: its items, then a message if there is one. A pile only shows its text after `delay`. */
        _renderDockFolderMenu(menu, folder, files, screen, message = files.length ? '' : 'Dossier vide', delay = 0) {
            menu.removeAll();
            this._fillDockFolderMenu(menu, folder, files, screen, message, delay);
            settleChildStyles(menu.box);
        }

        _fillDockFolderMenu(menu, folder, files, screen, message, delay) {
            const pile = this._isDockFolderStack(folder);
            const options = folderViewOptions(this._settings, pile ? 'pile' : 'grille',
                folder.open ? folder.get_uri() : `folder:${folder.get_uri()}`);
            if (!folder.open && !folder.preserveOrder)
                files = this._sortDockFolderFiles(files, options['sort-order']);
            if (pile) {
                this._renderDockPile(menu, screen, this._pileRows(menu, folder, files, screen, options, message), options, delay);
                return;
            }
            this._clearDockPile(menu);
            if (this._hasOpenAction(folder))
                this._addOpenFolderAction(menu, folder);
            if (files.length > 0)
                this._addFolderGrid(menu, folder, files, screen, options);
            if (message)
                menu.addMenuItem(new PopupMenu.PopupMenuItem(message, {reactive: false, can_focus: false}));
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
            if (this._hasOpenAction(folder))
                rows.unshift({name: folder.openLabel ?? OPEN_FOLDER, icon: 'folder', open: () => { menu.close(); this._openFolder(folder); }});
            if (message)
                rows.push({name: message});
            if (folder.retry)
                rows.push({name: 'Réessayer', icon: 'view-refresh-symbolic', open: folder.retry});
            return rows;
        }

        _addFolderGrid(menu, folder, files, screen, options) {
            const cellWidth = Math.max(72, options['icon-size'] + 20);
            const cellHeight = Math.max(72, options['icon-size'] + options['text-size'] * 2 + 12);
            const createItem = file => {
                const {button, icon} = createDockFolderItem({file, iconSize: options['icon-size'],
                    onOpen: file => this._openFolderItem(menu, file)});
                attachFolderItemHover(button, icon);
                attachGridTooltip(button, screen, file.name);
                button.set_size(cellWidth, cellHeight);
                const {stack} = stackButtonContent(button);
                this._decorateFolderItem(button, icon, stack, file, folder, menu, screen);
                if (file.app) {
                    const dot = addRunningDot(stack);
                    dot.visible = isAppRunning(file.app);
                    colorRunningDot(dot, this._settings.get_string('dock-running-dot-color'));
                }
                return button;
            };
            const columns = options.columns;
            const rowHeight = cellHeight + options['vertical-spacing'];
            const rows = Math.max(1, Math.floor((screen.monitor.height - 240) / rowHeight));
            const visibleFiles = folder.open ? files : files.slice(0, columns * options.rows);
            const scrollHeight = visibleFiles.length > columns * rows ? rows * rowHeight : 0;
            const gridWidth = columns * cellWidth + Math.max(0, columns - 1) * options['horizontal-spacing'] + 4;
            const availableWidth = Math.max(96, screen.monitor.width - 96);
            const scrollWidth = gridWidth > availableWidth ? availableWidth : 0;
            const grid = createDockFolderGrid(visibleFiles.map(createItem), columns,
                options['vertical-spacing'], options['horizontal-spacing']);
            const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
            item.add_child(scrollHeight || scrollWidth ? createDockFolderScroll(grid, scrollWidth, scrollHeight) : grid);
            menu.addMenuItem(item);
        }

        /** What an item has in both views: an application shows its notifications, and can be dragged out of its folder. */
        _decorateFolderItem(button, icon, stack, file, folder, menu, screen) {
            button.folderEntryUri = file.uri;
            if (!file.app)
                return;
            addFolderItemBadge(button, stack, icon, file.app.get_id(), this._notificationCountsByApp(), this._dockBadgeStyle());
            this._attachFolderItemPreview(screen, button, file.app, menu, this._isDockFolderStack(folder));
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
