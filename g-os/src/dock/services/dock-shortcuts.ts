import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {DockItem} from '../models/dock-item.ts';
import {createDockButton} from '../components/dock-button.ts';
import {readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';

/** Shortcut buttons of the Dock (overview, desktop, files, downloads, trash), trash state and application folders. */
export function withDockShortcuts(Base) {
    return class extends Base {
        _addDockShortcut(screen, name, icon, iconSize, callback, focusKey: any = null) {
            const button = createDockButton({name: typeof name === 'function' ? name() : name, icon, iconSize,
                padding: this._settings.get_int('dock-icon-padding')});
            const item = DockItem.for(button, screen)
                .setIdentity(`shortcut:${focusKey ?? (typeof icon === 'string' ? icon : name)}`, 'shortcut');
            this._attachTooltip(screen, button, name);
            item.configureActions({
                Clutter,
                onClick: callback,
                onScroll: () => false,
            });
            screen.dock.add_child(button);
            return button;
        }

        _syncTrashTracking() {
            if (!this._settings.get_boolean('show-dock') || !this._settings.get_boolean('show-dock-shortcuts') ||
                !this._settings.get_boolean('shortcut-trash')) {
                this._stopTrashTracking();
                return;
            }
            if (this._trashFile)
                return;
            this._trashFile = Gio.File.new_for_uri('trash:///');
            try {
                this._trashMonitor = this._trashFile.monitor_directory(Gio.FileMonitorFlags.NONE, null);
                this._trashMonitorId = this._trashMonitor.connect('changed', () => {
                    if (this._trashRefreshSource)
                        return;
                    this._trashRefreshSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
                        this._trashRefreshSource = 0;
                        this._refreshTrash();
                        return GLib.SOURCE_REMOVE;
                    });
                });
            } catch {
                this._trashPollSource = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 15, () => {
                    this._refreshTrash();
                    return GLib.SOURCE_CONTINUE;
                });
            }
            this._refreshTrash();
        }

        _refreshTrash() {
            if (!this._trashFile)
                return;
            if (this._trashRequest) {
                this._trashDirty = true;
                return;
            }
            const token = new Gio.Cancellable();
            this._trashRequest = token;
            this._trashFile.query_info_async('trash::item-count', Gio.FileQueryInfoFlags.NONE,
                GLib.PRIORITY_DEFAULT, token, (file, result) => {
                    let count: any = null;
                    try {
                        const info = file.query_info_finish(result);
                        if (info.has_attribute('trash::item-count'))
                            count = info.get_attribute_uint32('trash::item-count');
                    } catch {
                        count = null;
                    }
                    if (this._trashRequest !== token)
                        return;
                    this._trashRequest = null;
                    this._trashCount = count;
                    this._updateTrashButtons();
                    if (this._trashDirty) {
                        this._trashDirty = false;
                        this._refreshTrash();
                    }
                });
        }

        _stopTrashTracking() {
            this._trashRequest?.cancel();
            this._trashRequest = null;
            if (this._trashMonitor) {
                this._trashMonitor.disconnect(this._trashMonitorId);
                this._trashMonitor.cancel();
            }
            this._trashMonitor = null;
            for (const id of [this._trashRefreshSource, this._trashPollSource]) {
                if (id)
                    GLib.source_remove(id);
            }
            this._trashRefreshSource = 0;
            this._trashPollSource = 0;
            this._trashFile = null;
            this._trashDirty = false;
            this._trashCount = null;
        }

        _trashDescription() {
            if (this._trashCount === null)
                return 'Corbeille : état indisponible';
            if (this._trashCount === 0)
                return 'Corbeille vide';
            return `Corbeille : ${this._trashCount} élément${this._trashCount > 1 ? 's' : ''}`;
        }

        _updateTrashButtons() {
            for (const screen of this._screens) {
                if (!screen.trashButton)
                    continue;
                screen.trashButton.get_child().icon_name = this._trashCount > 0 ? 'user-trash-full' : 'user-trash';
                screen.trashButton.accessible_name = this._trashDescription();
            }
        }

        _normalizeDockAppFolders() {
            if (this._normalizingDockAppFolders || !this._settings.is_writable('dock-app-folders'))
                return;
            const folders: any[] = [];
            const collapsed: any[] = [];
            let changed = false;
            for (const folder of readAppFolders(this._settings)) {
                const apps = folder.apps.filter(id => this._appSystem.lookup_app(id));
                if (apps.length !== folder.apps.length)
                    changed = true;
                if (apps.length < 2) {
                    changed = true;
                    collapsed.push({folderId: folder.id, appId: apps[0] ?? null});
                } else {
                    folders.push({...folder, apps});
                }
            }
            if (!changed)
                return;
            const currentOrder = this._settings.get_strv('dock-item-order');
            let order = [...currentOrder];
            for (const {folderId, appId} of collapsed) {
                const folderKey = `app-folder:${folderId}`;
                if (!appId) {
                    order = order.filter(key => key !== folderKey);
                    continue;
                }
                const appKey = `app:${appId}`;
                const folderIndex = order.indexOf(folderKey);
                const appIndex = order.indexOf(appKey);
                const index = folderIndex >= 0 ? folderIndex : appIndex >= 0 ? appIndex : order.length;
                order = order.filter(key => key !== folderKey && key !== appKey);
                order.splice(Math.min(index, order.length), 0, appKey);
            }
            this._normalizingDockAppFolders = true;
            try {
                if (!writeAppFolders(this._settings, folders))
                    return;
                if (this._settings.is_writable('dock-item-order') &&
                    order.join('\n') !== currentOrder.join('\n'))
                    this._settings.set_strv('dock-item-order', order);
                for (const {appId} of collapsed) {
                    if (appId && !this._favorites.isFavorite(appId))
                        this._favorites.addFavorite(appId);
                }
            } finally {
                this._normalizingDockAppFolders = false;
            }
        }

        _isAppGridOpen() {
            return Main.overview.visible && !!Main.overview.dash?.showAppsButton?.checked;
        }

        _syncWorkspacesShortcuts() {
            const visible = !this._isAppGridOpen();
            for (const button of this._workspacesShortcutButtons)
                button.visible = visible;
        }

        _toggleAppGrid() {
            if (Main.overview.visible && Main.overview.dash?.showAppsButton?.checked) {
                Main.overview.hide();
                return;
            }
            Main.overview.showApps();
        }

        _updateDesktopButtons() {
            for (const screen of this._screens) {
                if (screen.desktopButton)
                    screen.desktopButton.accessible_name = this._desktop.actionName();
            }
        }
    };
}
