import St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {folderViewOptions} from '../../common/models/app-folders.ts';
import {mountActor, registerShadowDragSource} from 'gnome-extension-framework/ui';
import {registerStackLabel} from './stack-label-registry.ts';
import {conceal, reveal} from '../../common/services/motion.ts';
import {createDockFolderItem} from '../components/dock-folder-item.ts';
import {createDockFolderGrid, createDockFolderScroll} from '../components/dock-folder-grid.ts';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {disconnect} from 'gnome-extension-framework/runtime';
import {createFixedBox} from 'gnome-extension-framework/ui';
import {addRunningDot, isAppRunning} from './running-dot.ts';
import {DockAppBadge} from '../components/dock-app-badge.ts';
import {setNotificationBadgeCount} from './notification-badge.ts';

type DockFolderEntry = {name: string; uri: string; isDirectory: boolean; icon: Gio.Icon;
    size: number; modified: number};

// Folder listings change outside the extension, so keep this cache deliberately short-lived.
const DOCK_FOLDER_CACHE_TTL_MS = 2000;
/** Scale of a folder item's icon under the pointer: a small growth, as the Dock's own hover. */
const FOLDER_ITEM_HOVER_SCALE = 1.08;

export function withDockFolderMenus(Base) {
    return class extends Base {
        _openDockFolder(screen, button, folder) {
            if (!button.folderMenu) {
                let request: any = null;
                let disposed = false;
                button.folderMenu = this._createShortcutMenu(screen, button, {
                    onOpen: menu => {
                        request?.cancel();
                        menu.removeAll();
                        if (!this._isDockFolderStack(folder))
                            this._addOpenFolderAction(menu, folder);
                        menu.addMenuItem(new PopupMenu.PopupMenuItem('Chargement…', {
                            reactive: false,
                            can_focus: false,
                        }));
                        const token = new Gio.Cancellable();
                        request = token;
                        this._readDockFolderContents(folder, token).then(files => {
                            if (disposed || request !== token || token.is_cancelled() || !menu.isOpen)
                                return;
                            this._renderDockFolderMenu(menu, folder, files, screen);
                        }).catch(() => {
                            if (disposed || request !== token || token.is_cancelled() || !menu.isOpen)
                                return;
                            menu.removeAll();
                            if (!this._isDockFolderStack(folder))
                                this._addOpenFolderAction(menu, folder);
                            menu.addMenuItem(new PopupMenu.PopupMenuItem('Dossier indisponible', {
                                reactive: false,
                                can_focus: false,
                            }));
                        });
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
            button.folderMenu.open();
        }

        _addOpenFolderAction(menu, folder) {
            const item = menu.addAction(folder.openLabel ?? 'Ouvrir le dossier',
                () => this._openLocation(folder.sourceUri ?? folder.get_uri()));
            item.add_style_class_name('g-os-dock-folder-open');
            return item;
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

        _renderDockFolderMenu(menu, folder, files, screen: any = null) {
            menu.removeAll();
            menu.actor.remove_style_class_name('g-os-dock-folder-menu-fan');
            menu.actor.remove_style_class_name('g-os-dock-folder-menu-grid');
            const fan = this._isDockFolderStack(folder);
            if (!fan && !folder.open && folder.sourceUri !== null)
                this._addOpenFolderAction(menu, folder);
            menu.actor.add_style_class_name(fan ? 'g-os-dock-folder-menu-fan' : 'g-os-dock-folder-menu-grid');
            if (files.length === 0) {
                menu.addMenuItem(new PopupMenu.PopupMenuItem(folder.emptyMessage || 'Dossier vide', {
                    reactive: false,
                    can_focus: false,
                }));
                return;
            }

            menu._arrowAlignment = fan && screen?.position === 0 ? 0.82 : 0.5;
            if (screen?.position === 0 && menu.sourceActor)
                menu._boxPointer?.setPosition(menu._dockPositionAnchor ?? menu.sourceActor, menu._arrowAlignment);
            const options = folderViewOptions(this._settings, fan ? 'pile' : 'grille',
                folder.open ? folder.get_uri() : `folder:${folder.get_uri()}`);
            if (!folder.open && !folder.preserveOrder)
                files = this._sortDockFolderFiles(files, options['sort-order']);
            let content: Clutter.Actor | null = fan ? createFixedBox({styleClass: 'g-os-dock-folder-fan'}) : null;
            let scrollHeight = 0;
            let scrollWidth = 0;
            const cellWidth = Math.max(72, options['icon-size'] + 20);
            const cellHeight = Math.max(72, options['icon-size'] + options['text-size'] * 2 + 12);
            const counts = this._notificationCountsByApp();
            const openItem = file => {
                menu.close();
                if (file.app) {
                    file.app.activate();
                    Main.overview.hide();
                } else {
                    this._openLocation(file.uri);
                }
            };
            const createItem = file => {
                const {button: item, label, icon} = createDockFolderItem({file, fan, iconSize: options['icon-size'],
                    textSize: options['text-size'], onOpen: openItem});
                item.folderEntryUri = file.uri;
                (item as any).folderItemIcon = icon;
                attachFolderItemHover(item, icon);
                if (!fan)
                    attachGridTooltip(item, screen, file.name);
                if (fan)
                    registerStackLabel(menu.actor, label, item);
                if (!fan)
                    item.set_size(cellWidth, cellHeight);
                if (file.app) {
                    addNotificationBadge(item as St.Button, file.app.get_id(), counts, this._dockBadgeStyle());
                    addRunningDot(item as St.Button).visible = isAppRunning(file.app);
                    const delegate = {
                        app: file.app,
                        folderId: folder.get_uri().slice(11),
                        getDragActorSource: () => icon,
                    };
                    registerShadowDragSource({
                        controller: screen.interactionDnd,
                        actor: item as Clutter.Actor & {_delegate?: Record<string, unknown> | null},
                        St,
                        Clutter,
                        delegate,
                        callbacks: {onBegin: () => menu.close()},
                        lifecycle: screen.lifecycle,
                    });
                }
                return item;
            };

            if (fan) {
                const availableHeight = (screen?.monitor.height ?? 720) - 240;
                const itemHeight = Math.max(40, options['icon-size'] + 4, options['text-size'] + 26);
                const step = itemHeight + options.spacing;
                const count = Math.max(1, Math.floor(availableHeight / step));
                const visibleFiles = folder.open ? files : files.slice(0, options['max-files']);
                if (visibleFiles.length > count)
                    scrollHeight = Math.max(96, availableHeight);
                content!.set_size(292 + options['icon-size'],
                    visibleFiles.length * itemHeight + Math.max(0, visibleFiles.length - 1) * options.spacing + 4);
                visibleFiles.forEach((file, index) => {
                    const item = createItem(file);
                    item.set_size(232 + options['icon-size'], itemHeight);
                    item.set_position(28, 4 + index * step);
                    content!.add_child(item);
                });
            } else {
                const columns = options.columns;
                const rowHeight = cellHeight + options['vertical-spacing'];
                const rows = Math.max(1, Math.floor(((screen?.monitor.height ?? 720) - 240) / rowHeight));
                const visibleFiles = folder.open ? files : files.slice(0, columns * options.rows);
                if (visibleFiles.length > columns * rows)
                    scrollHeight = rows * rowHeight;
                const gridWidth = columns * cellWidth + Math.max(0, columns - 1) * options['horizontal-spacing'] + 4;
                const availableWidth = Math.max(96, (screen?.monitor.width ?? 1280) - 96);
                if (gridWidth > availableWidth)
                    scrollWidth = availableWidth;
                content = createDockFolderGrid(visibleFiles.map(createItem), columns,
                    options['vertical-spacing'], options['horizontal-spacing']);
            }

            const stack = content!;
            if (scrollHeight > 0 || scrollWidth > 0)
                content = createDockFolderScroll(stack, scrollWidth, scrollHeight);
            const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
            item.add_style_class_name(fan ? 'g-os-dock-folder-stack-container' : 'g-os-dock-folder-grid-container');
            item.add_child(content!);
            menu.addMenuItem(item);
            if (fan && screen?.position === 0 && menu.sourceActor && menu._boxPointer)
                this._alignDockStack(menu, stack);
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

        _alignDockStack(menu, stack) {
            let source = 0;
            let alignment = 0.82;
            const update = () => {
                if (source)
                    return;
                source = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                    source = 0;
                    const target = menu.sourceActor?.get_child();
                    const icon = stack.get_children()[0]?.folderItemIcon;
                    if (!menu.isOpen || !target?.mapped || !icon?.mapped || !menu.actor.mapped)
                        return GLib.SOURCE_REMOVE;
                    const [targetX] = target.get_transformed_position();
                    const [targetWidth] = target.get_transformed_size();
                    const [iconX] = icon.get_transformed_position();
                    const [iconWidth] = icon.get_transformed_size();
                    const delta = iconX + iconWidth / 2 - targetX - targetWidth / 2;
                    const theme = menu.actor.get_theme_node();
                    const margin = 4 * theme.get_length('-arrow-border-radius') +
                        theme.get_length('-arrow-border-width') + theme.get_length('-arrow-base');
                    const [, , width] = menu.actor.get_preferred_size();
                    if (Number.isFinite(delta) && Math.abs(delta) > 1 && width > margin) {
                        const next = Math.max(0, Math.min(1, alignment + delta / (width - margin)));
                        if (Math.abs(next - alignment) > 0.001) {
                            alignment = next;
                            menu._arrowAlignment = alignment;
                            menu._boxPointer.setPosition(menu._dockPositionAnchor ?? menu.sourceActor, alignment);
                        }
                    }
                    return GLib.SOURCE_REMOVE;
                });
            };
            const cleanup = new ResourceScope();
            cleanup.add(disconnect(menu.actor, menu.actor.connect('notify::allocation', update)));
            cleanup.add(disconnect(stack, stack.connect('notify::allocation', update)));
            stack.connect('destroy', () => {
                if (source)
                    GLib.source_remove(source);
                source = 0;
                cleanup.dispose();
            });
            update();
        }

        async _readDockFolderContents(folder, cancellable): Promise<DockFolderEntry[]> {
            const cacheKey = `dock-folder-contents:${folder.get_uri()}`;
            const cached = this._cache?.get(cacheKey) as DockFolderEntry[] | undefined;
            if (cached !== undefined)
                return cached;

            const enumerator = await new Promise<Gio.FileEnumerator>((resolve, reject) => {
                folder.enumerate_children_async(
                    'standard::name,standard::display-name,standard::type,standard::is-hidden,standard::icon,' +
                        'standard::size,time::modified',
                    Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
                    GLib.PRIORITY_DEFAULT,
                    cancellable,
                    (source, result) => {
                        try { resolve(source.enumerate_children_finish(result)); } catch (error) { reject(error); }
                    });
            });
            const files: DockFolderEntry[] = [];
            try {
                while (true) {
                    const batch = await new Promise<Gio.FileInfo[]>((resolve, reject) => {
                        enumerator.next_files_async(64, GLib.PRIORITY_DEFAULT, cancellable, (source, result) => {
                            try { resolve(source!.next_files_finish(result)); } catch (error) { reject(error); }
                        });
                    });
                    if (batch.length === 0)
                        break;
                    for (const info of batch) {
                        if (info.get_is_hidden())
                            continue;
                        const child = folder.get_child(info.get_name());
                        files.push({
                            name: info.get_display_name(),
                            uri: child.get_uri(),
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
            } finally {
                await new Promise<void>(resolve => {
                    enumerator.close_async(GLib.PRIORITY_DEFAULT, null, (source, result) => {
                        try { source!.close_finish(result); } catch {}
                        resolve();
                    });
                });
            }
        }

    };
}

/** The count badge of an application in a folder: a corner of its item, as the Dock's application icons have. */
function addNotificationBadge(item: St.Button, appId: string, counts: Map<string, number>, style: string): void {
    const badge = mountActor<St.Label>(DockAppBadge, {});
    badge.set_style(style);
    badge.x_align = Clutter.ActorAlign.END;
    badge.y_align = Clutter.ActorAlign.START;
    item.add_child(badge);
    Object.assign(item, {notificationBadge: badge, notificationAppId: appId});
    setNotificationBadgeCount(badge, counts.get(appId) ?? 0);
}

function syncFolderItemBadges(actor: Clutter.Actor & {notificationAppId?: string; notificationBadge?: St.Label},
    counts: Map<string, number>): void {
    if (actor.notificationAppId !== undefined && actor.notificationBadge)
        setNotificationBadgeCount(actor.notificationBadge, counts.get(actor.notificationAppId) ?? 0);
    for (const child of actor.get_children?.() ?? [])
        syncFolderItemBadges(child as Clutter.Actor, counts);
}

/** A folder item grows a little under the pointer, as a Dock icon does. Only its icon scales: the label stays put. */
function attachFolderItemHover(item: St.Button, icon: St.Icon | null): void {
    if (!icon)
        return;
    icon.set_pivot_point(0.5, 0.5);
    item.connect('notify::hover', () => {
        const scale = item.hover ? FOLDER_ITEM_HOVER_SCALE : 1;
        icon.ease({scaleX: scale, scaleY: scale, duration: 120, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    });
}

/**
 * In a grid the names are truncated: the full name of the file or application appears in the Dock tooltip above
 * the item, as the Dock's own icons show theirs.
 */
function attachGridTooltip(item: St.Button, screen: any, name: string): void {
    item.connect('notify::hover', () => {
        const tooltip = screen?.tooltip;
        if (!tooltip)
            return;
        if (!item.hover) {
            conceal(tooltip);
            return;
        }
        tooltip.text = name;
        screen.tooltipMeasureText = null;
        // The folder's menu is added after the tooltip: raise the tooltip above it, in the same layer.
        tooltip.get_parent()?.set_child_above_sibling(tooltip, null);
        reveal(tooltip);
        const [itemX, itemY] = item.get_transformed_position();
        const [itemWidth] = item.get_transformed_size();
        const [, width] = tooltip.get_preferred_width(-1);
        const [, height] = tooltip.get_preferred_height(width);
        const monitor = screen.monitor;
        const x = Math.max(monitor.x, Math.min(itemX + (itemWidth - width) / 2, monitor.x + monitor.width - width));
        const y = Math.max(monitor.y, itemY - height - 8);
        tooltip.set_position(Math.round(x), Math.round(y));
    });
    item.connect('destroy', () => {
        if (item.hover && screen?.tooltip)
            conceal(screen.tooltip);
    });
}
