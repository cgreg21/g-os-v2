import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {DEFAULT_FOLDER_PRESENTATION, readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';
import {isBareView, type FolderView} from '../../common/models/folder-views.ts';
import {DockItem} from '../models/dock-item.ts';
import {createDockButton} from './dock-buttons.ts';
import {WAIT} from './dock-pile.ts';
import {createTextButton, mountShellView, createTaskScheduler} from 'gnome-extension-framework/ui';
import {DockAppFolderButton} from '../components/dock-app-folder-button.ts';
import {folderPreviewLayout} from '../models/folder-preview.ts';
import {emptyStyles} from '../../common/services/style-looks.ts';
import {addNotificationBadge} from './notification-badge.ts';
import {isAppRunning} from './running-dot.ts';
import {stackButtonContent} from '../components/button-stack.ts';
import {decorateAppFolder} from './app-folder-presentation.ts';
import {SmartStackReader, type SmartStackKind} from './smart-stacks.ts';
import { errorMessage, watchFile, watchFolder, ResourceScope } from 'gnome-extension-framework/runtime';

type DockFolderButton = St.Button & {
    dockFocusKey: string;
    folderUri?: string;
    appFolderId?: string;
    appFolderApps?: string[];
    notificationBadge?: St.Bin;
    refreshAppFolderActivity?: () => void;
    folderMenu: PopupMenu.PopupMenu & {
        /** The view it shows now. */
        folderView?: FolderView;
    };
    /** What the menu of a smart stack shows, for `_renderDockFolderMenu`. */
    smartStack?: object;
    /** Makes the menu before it is asked for: see `withDockMenuPreparation`. */
    prepareMenu?: () => void;
    _delegate?: {getDragActorSource: () => Clutter.Actor};
};

export function withDockFolders(Base) {
    return class extends Base {
        _addDockFolder(screen, uri, iconSize, iconPadding) {
            const folder = Gio.File.new_for_uri(uri);
            const name = folder.get_basename() || uri;
            const iconName = this._desktopFolderIconName?.(uri) ?? 'folder';
            const button = createDockButton<DockFolderButton>({name, styleClass: 'g-os-dock-folder', icon: iconName, iconSize,
                padding: iconPadding});
            button.dockFocusKey = `folder:${uri}`;
            button.folderUri = uri;
            DockItem.for(button, screen).setIdentity(`folder:${uri}`, 'folder')
                .configureActions({Clutter, onClick: () => this._dockFolderMenu(screen, button, folder).open(), onScroll: () => false});
            button.prepareMenu = () => this._fillSampleMenu(this._dockFolderMenu(screen, button, folder), folder, screen);
            this._attachTooltip(screen, button, name);
            screen.folderButtons.push(button);
            emptyStyles(button);
            screen.dock.add_child(button);
            return button;
        }

        _addDockSmartStack(screen, kind: SmartStackKind, iconSize, iconPadding) {
            const title = kind === 'recent' ? 'Fichiers récemment ouverts' : 'Téléchargements récents';
            const button = createDockButton<DockFolderButton>({name: title, styleClass: 'g-os-dock-folder',
                icon: kind === 'recent' ? 'document-open-recent' : 'folder-download', iconSize, padding: iconPadding});
            // This identity is deliberately not a folder URI: reordering must not persist it in dock-folders.
            DockItem.for(button, screen).setIdentity(`smart:${kind}`, 'smart-stack')
                .configureActions({Clutter, onClick: () => this._smartStackMenu(screen, button, kind).open(), onScroll: () => false});
            button.prepareMenu = () => this._fillSampleMenu(this._smartStackMenu(screen, button, kind), button.smartStack, screen);
            this._attachTooltip(screen, button, title);
            emptyStyles(button);
            screen.dock.add_child(button);
            return button;
        }

        /** The menu of a smart stack, made once. */
        _smartStackMenu(screen, button: DockFolderButton, kind: SmartStackKind) {
            if (!button.folderMenu) {
                this._smartStackReader ??= new SmartStackReader({Gio, GLib,
                    privacy: new Gio.Settings({schema_id: 'org.gnome.desktop.privacy'})});
                const reader: SmartStackReader = this._smartStackReader;
                let request: Gio.Cancellable | null = null;
                let watching: ResourceScope | null = null;
                let stopPrivacy: (() => void) | null = null;
                const tasks = createTaskScheduler();
                let populated = false;
                let disposed = false;
                const adapter = {
                    get_uri: () => `smart:${kind}`,
                    sourceUri: kind === 'recent' ? 'recent:///' : reader.source(kind)?.get_uri() ?? null,
                    openLabel: kind === 'recent' ? 'Ouvrir les fichiers récents' : undefined,
                    retry: undefined as (() => void) | undefined,
                    preserveOrder: true,
                };
                button.smartStack = adapter;
                const stop = () => {
                    request?.cancel();
                    request = null;
                    tasks.cancelAll();
                    watching?.dispose();
                    watching = null;
                    stopPrivacy?.();
                    stopPrivacy = null;
                    populated = false;
                };
                const rememberFocus = (): string | null => {
                    let focused: any = global.stage.get_key_focus();
                    while (focused && focused !== button.folderMenu.actor) {
                        if (focused.folderEntryUri)
                            return focused.folderEntryUri;
                        focused = focused.get_parent();
                    }
                    return null;
                };
                const restoreFocus = (uri: string | null) => {
                    if (!uri)
                        return;
                    const find = (actor: Clutter.Actor & {folderEntryUri?: string}): Clutter.Actor | null => {
                        if (actor.folderEntryUri === uri)
                            return actor;
                        for (const child of actor.get_children()) {
                            const match = find(child);
                            if (match)
                                return match;
                        }
                        return null;
                    };
                    (find(button.folderMenu.actor) ?? button).grab_key_focus();
                };
                const addReloadAction = (menu: PopupMenu.PopupMenu, label: string) => {
                    // A normal menu action would close the menu and cancel the requested refresh.
                    const row = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
                    row.add_child(createTextButton({label, accessibleName: label, xExpand: true, onClick: () => { void load(); }}));
                    menu.addMenuItem(row);
                };
                const load = async () => {
                    const menu = button.folderMenu;
                    if (disposed || !menu?.isOpen)
                        return;
                    request?.cancel();
                    const token = new Gio.Cancellable();
                    request = token;
                    const days = this._settings.get_int('dock-smart-days');
                    adapter.retry = undefined;
                    if (!populated)
                        this._renderDockFolderMenu(menu, adapter, [], screen, 'Chargement…', WAIT);
                    try {
                        const result = await reader.read(kind, days, token);
                        if (disposed || request !== token || token.is_cancelled() || !menu.isOpen)
                            return;
                        const focused = rememberFocus();
                        this._renderDockFolderMenu(menu, adapter, result.files, screen, result.message ||
                            (result.files.length ? '' : `Aucun fichier au cours des ${days} derniers jours`));
                        if (!isBareView(menu.folderView))
                            addReloadAction(menu, 'Actualiser');
                        populated = true;
                        restoreFocus(focused);
                    } catch (error) {
                        if (disposed || request !== token || token.is_cancelled() || !menu.isOpen)
                            return;
                        console.warn('G-OS pile intelligente :', error);
                        adapter.retry = () => void load();
                        this._renderDockFolderMenu(menu, adapter, [], screen, `Pile indisponible : ${errorMessage(error)}`);
                        if (!isBareView(menu.folderView))
                            addReloadAction(menu, 'Réessayer');
                        populated = true;
                    } finally {
                        if (request === token)
                            request = null;
                    }
                };
                const queueRefresh = () => {
                    if (!disposed && button.folderMenu?.isOpen)
                        tasks.timeoutOnce('refresh', 250, () => void load());
                };
                button.folderMenu = this._createShortcutMenu(screen, button, {
                    onOpen: () => {
                        const source = reader.source(kind);
                        if (source && !watching) {
                            watching = new ResourceScope();
                            const followed = kind === 'recent'
                                ? watchFile(source, queueRefresh, watching, Gio.FileMonitorFlags.WATCH_MOVES)
                                : watchFolder(source, queueRefresh, watching);
                            if (!followed)
                                console.warn('G-OS pile intelligente : surveillance indisponible');
                        }
                        if (kind === 'recent' && !stopPrivacy) {
                            stopPrivacy = reader.watchPrivacy(() => {
                                request?.cancel();
                                populated = false;
                                void load();
                            });
                        }
                        tasks.interval('age', 60_000, () => void load());
                        void load();
                    },
                    onClose: stop,
                    onDestroy: () => { disposed = true; stop(); },
                });
            }
            return button.folderMenu;
        }

        _addDockAppFolder(screen, folder, iconSize, iconPadding) {
            const inputs = {name: folder.name, iconSize, padding: iconPadding};
            const icons = folder.apps.map(id => this._appSystem.lookup_app(id)?.get_icon?.() ?? null);
            const button = folder.icon
                ? createDockButton<DockFolderButton>({...inputs, styleClass: 'g-os-dock-app-folder', icon: folder.icon})
                : mountShellView(DockAppFolderButton, {...inputs, layout: folderPreviewLayout(icons, folder.presentation, iconSize),
                    background: folder.presentation.background}).view.node as DockFolderButton;
            button.dockFocusKey = `app-folder:${folder.id}`;
            button.appFolderId = folder.id;
            button.appFolderApps = folder.apps;
            // The unread notifications of the folder's applications, summed: the badge of an application's icon.
            const layers = stackButtonContent(button);
            button.notificationBadge = addNotificationBadge(layers.stack, layers.content, this._dockBadgeStyle());
            const item = DockItem.for(button, screen).setIdentity(`app-folder:${folder.id}`, 'app-folder');
            button._delegate = {getDragActorSource: () => layers.content};
            this._attachTooltip(screen, button, folder.name);
            this._attachWindowPreview(screen, button, () => folder.apps.map(id => this._appSystem.lookup_app(id)).filter(Boolean));
            const activity = decorateAppFolder(button, layers, {presentation: folder.presentation, apps: folder.apps,
                isRunning: id => isAppRunning(this._appSystem.lookup_app(id))});
            button.refreshAppFolderActivity = activity.refreshActivity;
            this._attachDockDot(button, activity.dot);
            this._updateAppFolderDot(button);
            item.configureActions({Clutter, onClick: () => this._appFolderMenu(screen, button, folder.id).open(), onScroll: () => false});
            button.prepareMenu = () => this._fillAppFolderMenu(this._appFolderMenu(screen, button, folder.id), folder.id, screen);
            emptyStyles(button);
            screen.dock.add_child(button);
        }

        /** The menu of an application folder, made once. */
        _appFolderMenu(screen, button: DockFolderButton, id: string) {
            return button.folderMenu ??= this._createShortcutMenu(screen, button,
                {onOpen: menu => this._fillAppFolderMenu(menu, id, screen)});
        }

        _fillAppFolderMenu(menu, id: string, screen) {
            const current = readAppFolders(this._settings).find(item => item.id === id);
            const files = (current?.apps ?? []).map(id => this._appSystem.lookup_app(id)).filter(Boolean)
                .map(app => ({name: app.get_name(), app, isDirectory: false,
                    icon: app.get_app_info?.().get_icon() ?? null}));
            const adapter = {get_uri: () => `app-folder:${id}`, view: current?.view ?? -1,
                open: () => Main.overview.showApps()};
            // A menu stays as it is from one opening to the next; a pile comes in again each time.
            const from = JSON.stringify([current, this._dockSettingsRevision(), screen.monitor.width, screen.monitor.height,
                files.map(({name, app, icon}) => [name, icon?.to_string(), isAppRunning(app)])]);
            if (menu.filledFrom === from && !isBareView(menu.folderView))
                return;
            menu.filledFrom = from;
            this._renderDockFolderMenu(menu, adapter, files, screen);
        }

        /** Changes with the settings of the Dock, which say how the items of a folder look. */
        _dockSettingsRevision(): number {
            if (this._dockSettingsChanges === undefined) {
                this._dockSettingsChanges = 0;
                this._scope.connect(this._settings, 'changed', (_settings, key: string) => {
                    if (/^dock-|icon/.test(key))
                        this._dockSettingsChanges++;
                });
                this._scope.add(() => { this._dockSettingsChanges = undefined; });
            }
            return this._dockSettingsChanges;
        }

        /** A folder shows the running dot while one of its applications runs, as an application icon does. */
        _updateAppFolderDot(button) {
            button.refreshAppFolderActivity?.();
        }

        _syncAppFolderDots() {
            for (const screen of this._screens) {
                for (const button of screen.dock?.get_children() ?? []) {
                    if (button.appFolderId)
                        this._updateAppFolderDot(button);
                }
            }
        }

        _groupDockApplications(sourceId, targetId, folderId: any = null, screen: any = null) {
            if (!this._appSystem.lookup_app(sourceId) || !this._settings.is_writable('dock-app-folders'))
                return false;
            const folders = readAppFolders(this._settings);
            let target = folderId ? folders.find(folder => folder.id === folderId) : null;
            const created = !target;
            const dock = screen?.dock ?? this._screens.find(item => item.dock)?.dock;
            const order = [...new Set([...this._settings.get_strv('dock-item-order'),
                ...(dock?.get_children().filter(button => button.dockFocusKey).map(button => button.dockFocusKey) ?? [])])];
            if (folderId && !target)
                return false;
            if (!target) {
                if (sourceId === targetId || (targetId && !this._appSystem.lookup_app(targetId)))
                    return false;
                target = {id: GLib.uuid_string_random(), name: 'Applications', apps: targetId ? [targetId] : [], icon: '', view: -1, presentation: {...DEFAULT_FOLDER_PRESENTATION}};
                folders.push(target);
            }
            for (const folder of folders)
                folder.apps = folder.apps.filter(id => id !== sourceId && (folder === target || id !== targetId));
            if (!target.apps.includes(sourceId))
                target.apps.push(sourceId);
            const saved = writeAppFolders(this._settings, folders);
            if (saved && created && this._settings.is_writable('dock-item-order')) {
                const index = order.indexOf(`app:${targetId ?? sourceId}`);
                order.splice(index >= 0 ? index : order.length, 0, `app-folder:${target.id}`);
                this._settings.set_strv('dock-item-order', order);
            }
            return saved;
        }

    };
}
