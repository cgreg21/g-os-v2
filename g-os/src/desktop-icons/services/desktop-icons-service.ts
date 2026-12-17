import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {ResourceScope, connectGObjectSignal} from 'gnome-extension-framework/runtime';
import type {Service} from '../../app/service.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {ScreensService} from '../../core/services/screens-service.ts';
import type {LayoutService} from '../../core/services/layout-service.ts';
import type {DesktopMenuService} from '../../core/services/desktop-menu-service.ts';
import {openLocation} from '../../core/services/apps.ts';
import {createGLibTaskScheduler} from '../../core/services/glib-task-scheduler.ts';
import type {DockService} from '../../dock/services/dock-service.ts';
import type {DesktopWidgetsService} from '../../widget-system/services/desktop-widgets-service.ts';
import {desktopFolder, locationItems, readDesktopFolder, type DesktopItem} from './items.ts';
import {openDesktopItem, pasteDesktopItems, promptFileName, trashDesktopItems} from './file-ops.ts';
import {closeIconMenu, openIconMenu, type IconMenuActions} from './icon-menu.ts';
import {DesktopSelection, type IconButton} from './selection.ts';
import {backgroundManagers, DesktopIconViews} from './icon-views.ts';

const CATEGORIES = ['folder', 'home', 'removable', 'network'];
const DOCK_CATEGORIES = ['home', 'removable', 'network'];

/**
 * Icons on the desktop: the files of the Desktop folder, the home folder, drives and network shares, as
 * chosen in the preferences (`desktop-icons-show-*`). The same locations can appear in the Dock
 * (`dock-icons-show-*`). Files can be opened, copied, pasted, renamed and trashed from the icons' menus.
 */
export class DesktopIconsService implements Service {
    private scope = new ResourceScope();
    /** Exists while icons are shown: folder and volume monitors, selection, background menu items. */
    private tracking: ResourceScope | undefined;
    private readonly tasks = createGLibTaskScheduler();
    private readonly volumes = Gio.VolumeMonitor.get();
    private views: DesktopIconViews | undefined;
    private selection: DesktopSelection | undefined;
    private menu: PopupMenu.PopupMenu | null = null;
    private dialog: { close(): void } | null = null;
    private reading: Gio.Cancellable | null = null;
    private rebuildDock = false;
    private readonly extendedMenus = new WeakSet<object>();
    private readonly actions: IconMenuActions = {
        paste: uri => void pasteDesktopItems(uri, () => this.queueRefresh()),
        newFolder: uri => this.promptName({uri, name: 'Nouveau dossier', createDirectory: true}),
        rename: item => this.promptName(item),
        trash: items => void trashDesktopItems(items, () => this.queueRefresh()),
    };

    constructor(
        private readonly settings: SettingsService,
        private readonly screens: ScreensService,
        private readonly layout: LayoutService,
        private readonly desktopMenu: DesktopMenuService,
        private readonly dock: DockService,
        private readonly widgets: DesktopWidgetsService,
    ) {}

    start(): void {
        const scope = this.scope;
        const views = new DesktopIconViews(this.settings, this.layout, this.widgets, {
            click: button => this.selection?.click(button),
            menu: button => this.openMenu(button),
            backgroundMenu: (index, x, y) => this.openBackgroundMenu(index, x, y),
        });
        this.views = views;
        this.selection = new DesktopSelection(() => views.buttons.values(), openDesktopItem);
        scope.add(() => views.destroy());
        for (const signal of ['mount-added', 'mount-removed', 'mount-changed', 'volume-added', 'volume-removed', 'volume-changed'])
            connectGObjectSignal(this.volumes, signal, () => this.queueRefresh(true), scope);
        this.settings.watch(key => key.startsWith('desktop-icons-') && key !== 'desktop-icons-layout', () => this.sync(), scope);
        this.layout.onRestored(() => this.sync(), scope);
        scope.add(this.screens.screens.subscribe(() => this.tasks.idle('sync', () => this.sync())));
        this.widgets.onActorsChanged(() => views.queueLayout(), scope);
        this.desktopMenu.provide((index, x, y, width, height) => this.openBackgroundMenu(index, x, y, width, height), scope);
        this.dock.setLocationShortcuts(add => this.addDockShortcuts(add), scope);
        this.tasks.idle('sync', () => this.sync());
    }

    stop(): void {
        this.tasks.cancelAll();
        this.stopTracking();
        this.scope.dispose();
        this.scope = new ResourceScope();
        this.views = undefined;
        this.selection = undefined;
    }

    private queueRefresh(rebuildDock = false): void {
        this.rebuildDock ||= rebuildDock;
        this.tasks.timeout('refresh', 180, () => {
            if (this.tracking)
                this.sync();
            if (this.rebuildDock)
                this.dock.queueRebuild();
            this.rebuildDock = false;
        });
    }

    private sync(): void {
        const views = this.views;
        if (!views)
            return;
        this.closeMenu();
        this.reading?.cancel();
        views.clear();
        if (!CATEGORIES.some(name => this.settings.bool(`desktop-icons-show-${name}`))) {
            this.stopTracking();
            return;
        }
        this.startTracking();
        this.extendBackgroundMenus(this.tracking!);
        const reading = new Gio.Cancellable();
        this.reading = reading;
        const files = this.settings.bool('desktop-icons-show-folder') ? readDesktopFolder(desktopFolder(), reading) : Promise.resolve([]);
        files.then(files => {
            if (reading.is_cancelled() || this.views !== views)
                return;
            const locations = locationItems(this.volumes).filter(item => this.settings.bool(`desktop-icons-show-${item.category}`));
            const items = [...files, ...locations].sort((first, second) =>
                first.name.localeCompare(second.name, undefined, {sensitivity: 'base', numeric: true}));
            const saved = views.readLayout();
            for (const monitor of Main.layoutManager.monitors) {
                items.forEach((item, index) => {
                    const button = views.create(item, monitor, index, saved);
                    if (this.selection?.has(item.id))
                        button.add_style_pseudo_class('selected');
                });
            }
        }).catch(logError);
    }

    private startTracking(): void {
        if (this.tracking)
            return;
        const tracking = new ResourceScope();
        this.tracking = tracking;
        try {
            const monitor = desktopFolder().monitor_directory(Gio.FileMonitorFlags.NONE, null);
            connectGObjectSignal(monitor, 'changed', () => this.queueRefresh(), tracking);
            tracking.add(() => monitor.cancel());
        } catch {}
        this.selection?.track(picked => this.views?.isBackground(picked) ?? false, () => this.closeMenu(), tracking);
    }

    private stopTracking(): void {
        this.dialog?.close();
        this.dialog = null;
        this.reading?.cancel();
        this.reading = null;
        this.closeMenu();
        this.views?.clear();
        this.tracking?.dispose();
        this.tracking = undefined;
    }

    /** Adds the desktop actions (open the Desktop folder, new folder, paste, select all) to the Shell's desktop menus. */
    private extendBackgroundMenus(scope: ResourceScope): void {
        const folder = () => desktopFolder().get_uri();
        for (const manager of backgroundManagers()) {
            const menu = manager.backgroundActor?._backgroundMenu;
            if (!menu || this.extendedMenus.has(menu))
                continue;
            this.extendedMenus.add(menu);
            const items = [
                menu.addAction('Ouvrir le dossier Bureau', () => openLocation(folder())),
                menu.addAction('Nouveau dossier…', () => this.actions.newFolder(folder())),
                menu.addAction('Coller', () => this.actions.paste(folder())),
                menu.addAction('Tout sélectionner', () => this.selection?.selectAll()),
            ];
            let alive = true;
            const id = menu.connect('destroy', () => { alive = false; });
            scope.add(() => {
                this.extendedMenus.delete(menu);
                if (!alive)
                    return;
                menu.disconnect(id);
                for (const item of items)
                    item.destroy();
            });
        }
    }

    /** Opens the desktop menu of a monitor, hanging from a point or from the bounds of a panel button. */
    private openBackgroundMenu(monitorIndex: number, x: number, y: number, width = 0, height = 0): void {
        const menu = backgroundManagers()[monitorIndex]?.backgroundActor?._backgroundMenu;
        if (!menu)
            return;
        this.closeMenu();
        Main.layoutManager.setDummyCursorGeometry(x, y, width, height);
        menu.open();
    }

    private openMenu(button: IconButton): void {
        const selection = this.selection;
        if (!selection)
            return;
        this.closeMenu();
        if (!selection.has(button.desktopItem.id))
            selection.set([button.desktopItem.id]);
        this.menu = openIconMenu(button, selection.items(), this.actions);
    }

    private closeMenu(): void {
        const menu = this.menu;
        this.menu = null;
        if (menu)
            closeIconMenu(menu);
    }

    private promptName(item: Pick<DesktopItem, 'uri' | 'name' | 'createDirectory'>): void {
        this.dialog?.close();
        this.dialog = promptFileName(item, () => this.queueRefresh());
    }

    /** The locations chosen for the Dock (`dock-icons-show-*`), as Dock shortcuts. */
    private addDockShortcuts(add: (name: string, iconName: string, open: () => void, focusKey: string) => void): void {
        const enabled = new Set(DOCK_CATEGORIES.filter(category => this.settings.bool(`dock-icons-show-${category}`)));
        if (enabled.size === 0)
            return;
        for (const item of locationItems(this.volumes)) {
            if (!enabled.has(item.category))
                continue;
            const themed = item.icon instanceof Gio.ThemedIcon ? item.icon.get_names()[0] : null;
            add(item.name, item.iconName || themed || 'drive-removable-media-symbolic', () => openDesktopItem(item), `location:${item.id}`);
        }
    }
}
