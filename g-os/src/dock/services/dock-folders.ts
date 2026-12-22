import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {DEFAULT_FOLDER_PRESENTATION, readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';
import {DockItem} from '../models/dock-item.ts';
import {createDockButton} from './dock-buttons.ts';
import {createTextButton, mountActor, mountShellView} from 'gnome-extension-framework/ui';
import {DockAppBadge} from '../components/dock-app-badge.ts';
import {DockAppFolderButton} from '../components/dock-app-folder-button.ts';
import {folderPreviewLayout} from '../models/folder-preview.ts';
import {isAppRunning} from './running-dot.ts';
import {stackButtonContent} from '../components/button-stack.ts';
import {decorateAppFolder} from './app-folder-presentation.ts';
import {SmartStackReader, type SmartStackKind} from './smart-stacks.ts';
import {errorMessage} from 'gnome-extension-framework/runtime';

type DockFolderButton = St.Button & {
    dockFocusKey: string;
    folderUri?: string;
    appFolderId?: string;
    appFolderApps?: string[];
    notificationBadge?: St.Label;
    refreshAppFolderActivity?: () => void;
    folderMenu: PopupMenu.PopupMenu;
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
                .configureActions({Clutter, onClick: () => this._openDockFolder(screen, button, folder), onScroll: () => false});
            this._attachTooltip(screen, button, name);
            screen.folderButtons.push(button);
            screen.dock.add_child(button);
            return button;
        }

        _addDockSmartStack(screen, kind: SmartStackKind, iconSize, iconPadding) {
            const title = kind === 'recent' ? 'Fichiers récemment ouverts' : 'Téléchargements récents';
            const button = createDockButton<DockFolderButton>({name: title, styleClass: 'g-os-dock-folder',
                icon: kind === 'recent' ? 'document-open-recent' : 'folder-download', iconSize, padding: iconPadding});
            // This identity is deliberately not a folder URI: reordering must not persist it in dock-folders.
            DockItem.for(button, screen).setIdentity(`smart:${kind}`, 'smart-stack')
                .configureActions({Clutter, onClick: () => this._openDockSmartStack(screen, button, kind), onScroll: () => false});
            this._attachTooltip(screen, button, title);
            screen.dock.add_child(button);
            return button;
        }

        _openDockSmartStack(screen, button: DockFolderButton, kind: SmartStackKind) {
            if (!button.folderMenu) {
                this._smartStackReader ??= new SmartStackReader({Gio, GLib,
                    privacy: new Gio.Settings({schema_id: 'org.gnome.desktop.privacy'})});
                const reader: SmartStackReader = this._smartStackReader;
                let request: Gio.Cancellable | null = null;
                let monitor: Gio.FileMonitor | null = null;
                let monitorSignal = 0;
                let stopPrivacy: (() => void) | null = null;
                let refreshSource = 0;
                let ageSource = 0;
                let populated = false;
                let disposed = false;
                const adapter = {
                    get_uri: () => `smart:${kind}`,
                    sourceUri: kind === 'recent' ? 'recent:///' : reader.source(kind)?.get_uri() ?? null,
                    openLabel: kind === 'recent' ? 'Ouvrir les fichiers récents' : 'Ouvrir Téléchargements',
                    preserveOrder: true,
                    emptyMessage: '',
                };
                const stop = () => {
                    request?.cancel();
                    request = null;
                    if (refreshSource)
                        GLib.source_remove(refreshSource);
                    if (ageSource)
                        GLib.source_remove(ageSource);
                    refreshSource = ageSource = 0;
                    if (monitor) {
                        monitor.disconnect(monitorSignal);
                        monitor.cancel();
                        monitor = null;
                    }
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
                    if (!populated) {
                        menu.removeAll();
                        if (!this._isDockFolderStack(adapter) && adapter.sourceUri !== null)
                            this._addOpenFolderAction(menu, adapter);
                        menu.addMenuItem(new PopupMenu.PopupMenuItem('Chargement…', {reactive: false, can_focus: false}));
                    }
                    try {
                        const result = await reader.read(kind, days, token);
                        if (disposed || request !== token || token.is_cancelled() || !menu.isOpen)
                            return;
                        const focused = rememberFocus();
                        adapter.emptyMessage = result.message || `Aucun fichier au cours des ${days} derniers jours`;
                        this._renderDockFolderMenu(menu, adapter, result.files, screen);
                        if (result.files.length && result.message)
                            menu.addMenuItem(new PopupMenu.PopupMenuItem(result.message, {reactive: false, can_focus: false}));
                        if (!this._isDockFolderStack(adapter))
                            addReloadAction(menu, 'Actualiser');
                        populated = true;
                        restoreFocus(focused);
                    } catch (error) {
                        if (disposed || request !== token || token.is_cancelled() || !menu.isOpen)
                            return;
                        console.warn('G-OS pile intelligente :', error);
                        adapter.emptyMessage = `Pile indisponible : ${errorMessage(error)}`;
                        this._renderDockFolderMenu(menu, adapter, [], screen);
                        addReloadAction(menu, 'Réessayer');
                        populated = true;
                    } finally {
                        if (request === token)
                            request = null;
                    }
                };
                const queueRefresh = () => {
                    if (disposed || !button.folderMenu?.isOpen || refreshSource)
                        return;
                    refreshSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 250, () => {
                        refreshSource = 0;
                        void load();
                        return GLib.SOURCE_REMOVE;
                    });
                };
                button.folderMenu = this._createShortcutMenu(screen, button, {
                    onOpen: () => {
                        const source = reader.source(kind);
                        if (source && !monitor) {
                            try {
                                monitor = kind === 'recent'
                                    ? source.monitor_file(Gio.FileMonitorFlags.WATCH_MOVES, null)
                                    : source.monitor_directory(Gio.FileMonitorFlags.NONE, null);
                                monitorSignal = monitor.connect('changed', queueRefresh);
                            } catch (error) {
                                console.warn('G-OS pile intelligente : surveillance indisponible', error);
                            }
                        }
                        if (kind === 'recent' && !stopPrivacy) {
                            stopPrivacy = reader.watchPrivacy(() => {
                                request?.cancel();
                                populated = false;
                                void load();
                            });
                        }
                        if (!ageSource)
                            ageSource = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 60, () => {
                                void load();
                                return GLib.SOURCE_CONTINUE;
                            });
                        void load();
                    },
                    onClose: stop,
                    onDestroy: () => { disposed = true; stop(); },
                });
            }
            button.folderMenu.open();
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
            button.notificationBadge = mountActor<St.Label>(DockAppBadge, {});
            button.notificationBadge.set_style(this._dockBadgeStyle());
            button.notificationBadge.x_align = Clutter.ActorAlign.END;
            button.notificationBadge.y_align = Clutter.ActorAlign.START;
            const layers = stackButtonContent(button);
            layers.stack.add_child(button.notificationBadge);
            const item = DockItem.for(button, screen).setIdentity(`app-folder:${folder.id}`, 'app-folder');
            button._delegate = {getDragActorSource: () => layers.content};
            this._attachTooltip(screen, button, folder.name);
            const activity = decorateAppFolder(button, layers, {presentation: folder.presentation, apps: folder.apps,
                isRunning: id => isAppRunning(this._appSystem.lookup_app(id))});
            button.refreshAppFolderActivity = activity.refreshActivity;
            this._attachDockDot(button, activity.dot);
            this._updateAppFolderDot(button);
            item.configureActions({Clutter, onClick: () => {
                button.folderMenu ??= this._createShortcutMenu(screen, button, {onOpen: menu => {
                    const current = readAppFolders(this._settings).find(item => item.id === folder.id);
                    const files = (current?.apps ?? []).map(id => this._appSystem.lookup_app(id)).filter(Boolean)
                        .map(app => ({name: app.get_name(), app, isDirectory: false,
                            icon: app.get_app_info?.().get_icon() ?? null}));
                    const adapter = {get_uri: () => `app-folder:${folder.id}`, view: current?.view ?? -1,
                        open: () => Main.overview.showApps()};
                    this._renderDockFolderMenu(menu, adapter, files, screen);
                }});
                button.folderMenu.open();
            }, onScroll: () => false});
            screen.dock.add_child(button);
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
