import { conceal } from 'gnome-extension-framework/ui';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {DockItem} from '../models/dock-item.ts';
import {createDockButton} from './dock-buttons.ts';
import {readAppFolders} from '../../common/models/app-folders.ts';
import {gnomeLogo, launcherIcon, openLocation} from '../../core/services/apps.ts';

/** Builds the items of every Dock: applications, launcher, shortcuts, folders, stacks and widgets. */
export function withDockBuild(Base) {
    return class extends Base {
        /** Fills the Docks. With `appsOnly`, what is not an application stays as it is, unless it has changed as well. */
        _rebuildDock(appsOnly = false) {
            if (!appsOnly)
                this._markDockItemsChanged();
            const focus = this._captureDockFocus();
            const favorites = this._favorites.getFavorites();
            const favoriteIds = new Set(favorites.map(app => app.get_id()));
            const running = this._settings.get_boolean('show-running-apps')
                ? this._appSystem.get_running() : [];
            const workspaceApps = this._settings.get_boolean('dock-current-workspace');
            const workspace = workspaceApps ? global.workspace_manager.get_active_workspace() : null;
            const tracking = this._settings.get_boolean('show-dock') && this._settings.get_boolean('show-running-apps');
            this._syncWorkspaceSignals(tracking ? workspace : null);
            this._syncRunningAppSignals(workspaceApps && tracking ? running : []);
            const dockFolders = this._settings.get_strv('dock-folders');
            const appFolders = readAppFolders(this._settings);
            const groupedApps = new Set(appFolders.flatMap(folder => folder.apps));
            const visibleFavorites = favorites.filter(app => !groupedApps.has(app.get_id()));
            const shortcuts = new Set(this._settings.get_boolean('show-dock-shortcuts')
                ? ['overview', 'desktop', 'files', 'downloads', 'trash']
                    .filter(name => this._settings.get_boolean(`shortcut-${name}`)) : []);
            const downloads = shortcuts.has('downloads')
                ? GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOWNLOAD) : null;
            if (!downloads)
                shortcuts.delete('downloads');
            const apps = [...visibleFavorites, ...running.filter(app =>
                !groupedApps.has(app.get_id()) && !favoriteIds.has(app.get_id()) && (!workspaceApps || app.get_windows().some(window =>
                    !window.skip_taskbar && window.located_on_workspace(workspace))))];
            const content = {apps, shortcuts, downloads, dockFolders, appFolders};

            for (const screen of this._screens) {
                if (!screen.dock)
                    continue;
                const menuOpen = (screen.appButtons ?? []).some(button => button._menu?.isOpen) ||
                    this._windowPreviewOpen(screen) ||
                    (screen.shortcutMenus ?? []).some(menu => menu.isOpen);
                if (menuOpen || screen.reorder) {
                    screen.rebuildPending = true;
                    for (const button of screen.appButtons ?? []) {
                        if (button.app.state === Shell.AppState.STARTING)
                            button.add_style_pseudo_class('starting');
                        else
                            button.remove_style_pseudo_class('starting');
                    }
                    continue;
                }
                screen.rebuildPending = false;
                // The size of the last build usually still fits: the Dock is filled again only for a new size.
                const length = screen.position === 0 ? screen.monitor.width : screen.monitor.height;
                screen.dockIconSize ??= this._dockIconSizes.get(length) ?? this._settings.get_int('icon-size');
                for (let pass = 1; ; pass++) {
                    this._fillDock(screen, screen.dockIconSize, content);
                    const fitted = this._fittedDockIconSize(screen);
                    if (fitted === screen.dockIconSize || pass === 4)
                        break;
                    screen.dockIconSize = fitted;
                }
                this._dockIconSizes.set(length, screen.dockIconSize);
                this._configureDockOrder(screen);
                this._configureDockMagnification(screen);
                this._setDockInteraction(screen, this._settings.get_int('dock-background-mode') !== 1);
                this._queueDockMenuPreparation(screen);
                this._queueDockRehearsal(screen);
            }
            this._positionDock();
            this._updateDockIconGeometries();
            this._updateDockActiveApp();
            this._updateNotificationCounts();
            this._updateTransferIndicators();
            this._updateTrashButtons();
            this._updateAttentionIndicators();
            this._restoreDockFocus(focus);
        }

        /** Folders, shortcuts or widgets may have changed: the next filling makes them again. */
        _markDockItemsChanged() {
            for (const screen of this._screens)
                screen.dockItemsChanged = true;
        }

        /** Replaces the items of a Dock with those of `content`, at one icon size. Application buttons and widgets are kept. */
        _fillDock(screen, iconSize, {apps, shortcuts, downloads, dockFolders, appFolders}) {
            const iconPadding = this._settings.get_int('dock-icon-padding');
            if (!screen.dockItemsChanged && screen.filledIconSize === iconSize) {
                conceal(screen.tooltip);
                this._fillDockApps(screen, apps, iconSize, iconPadding);
                return;
            }
            screen.dockItemsChanged = false;
            screen.filledIconSize = iconSize;
            for (const button of screen.appButtons ?? []) {
                if (button.get_parent() === screen.dock)
                    screen.dock.remove_child(button);
            }
            conceal(screen.tooltip);
            const widgets = this._takeDockWidgets(screen);
            screen.dock.destroy_all_children();
            screen.shortcutMenus = [];
            screen.desktopButton = null;
            screen.trashButton = null;
            screen.folderButtons = [];
            this._fillDockApps(screen, apps, iconSize, iconPadding);
            this._addDockLauncherAndShortcuts(screen, shortcuts, downloads, iconSize, iconPadding);
            this._locationShortcuts?.(screen, iconSize);
            for (const uri of dockFolders)
                this._addDockFolder(screen, uri, iconSize, iconPadding);
            for (const kind of ['recent', 'downloads'] as const) {
                if (this._settings.get_boolean(`dock-smart-${kind}`))
                    this._addDockSmartStack(screen, kind, iconSize, iconPadding);
            }
            for (const folder of appFolders)
                this._addDockAppFolder(screen, folder, iconSize, iconPadding);
            this._addDockWidgetInstances(screen, widgets, iconSize, iconPadding);
        }

        /** Puts the applications first in the Dock; the ones that are there already keep their button. */
        _fillDockApps(screen, apps, iconSize, iconPadding) {
            const existingAppButtons = new Map<string, any>();
            for (const button of (screen.appButtons ?? []) as (any)[])
                existingAppButtons.set(button.app.get_id(), button);
            screen.appButtons = [];
            const place = button => {
                const index = screen.appButtons.push(button) - 1;
                if (button.get_parent() === screen.dock)
                    screen.dock.set_child_at_index(button, index);
                else
                    screen.dock.insert_child_at_index(button, index);
            };
            for (const app of apps) {
                const existingButton = existingAppButtons.get(app.get_id());
                // An application icon cannot change size in place: its texture is replaced, and with it its animations.
                if (existingButton?.app === app && existingButton.icon.iconSize === iconSize) {
                    existingAppButtons.delete(app.get_id());
                    DockItem.for(existingButton, screen).setIdentity(`app:${app.get_id()}`, 'application')
                        .setContextMenu(existingButton._menu, '_menu');
                    existingButton.accessible_name = this._appDescription(app, screen);
                    this._styleDockButton(existingButton, iconPadding);
                    if (app.state === Shell.AppState.STARTING)
                        existingButton.add_style_pseudo_class('starting');
                    else
                        existingButton.remove_style_pseudo_class('starting');
                    if (!existingButton._dockHoverAnimationUpdate)
                        this._attachMagnification(screen, existingButton, existingButton.icon.icon);
                    existingButton._dockHoverAnimationUpdate?.(true);
                    if (existingButton._dockHoverAnimationUpdate)
                        screen.hoverAnimationUpdates.add(existingButton._dockHoverAnimationUpdate);
                    place(existingButton);
                    this._positionNotificationBadge(existingButton);
                    this._positionTransferProgress(existingButton);
                    continue;
                }
                if (existingButton) {
                    existingAppButtons.delete(app.get_id());
                    existingButton.destroy();
                }
                place(this._createDockAppButton(screen, app, iconSize, iconPadding));
            }
            for (const button of existingAppButtons.values())
                button.destroy();
        }

        _addDockLauncherAndShortcuts(screen, shortcuts, downloads, iconSize, iconPadding) {
            const showApps = createDockButton({name: 'Afficher les applications', styleClass: 'g-os-show-apps',
                icon: launcherIcon(this._settings, 'dock', this._dir), fallbackGicon: gnomeLogo(this._dir), iconSize, padding: iconPadding});
            DockItem.for(showApps, screen).setIdentity('shortcut:applications', 'launcher')
                .configureActions({
                    Clutter,
                    onClick: () => this._toggleAppGrid(),
                    onScroll: () => false,
                });
            this._attachLaunchpadMenu(screen, showApps);
            this._attachTooltip(screen, showApps, 'Applications');
            screen.dock.add_child(showApps);
            if (shortcuts.size > 0) {
                if (shortcuts.has('overview')) {
                    const workspacesButton = this._addDockShortcut(screen, 'Fenêtres et espaces de travail',
                        'view-grid', iconSize, () => Main.overview.show());
                    workspacesButton.dockSetting = 'shortcut-overview';
                    this._workspacesShortcutButtons.add(workspacesButton);
                    workspacesButton.connect('destroy', () => this._workspacesShortcutButtons.delete(workspacesButton));
                    workspacesButton.visible = !this._isAppGridOpen();
                }
                if (shortcuts.has('desktop')) {
                    screen.desktopButton = this._addDockShortcut(screen, () => this._desktop.actionName(),
                        'user-desktop', iconSize, () => this._desktop.toggle());
                    screen.desktopButton.dockSetting = 'shortcut-desktop';
                }
                if (shortcuts.has('files')) {
                    const filesApp = this._appSystem.lookup_app('org.gnome.Nautilus.desktop');
                    const filesIcon = filesApp?.get_icon() ?? 'folder';
                    const button = this._addDockShortcut(screen, 'Fichiers', filesIcon, iconSize,
                        () => openLocation(Gio.File.new_for_path(GLib.get_home_dir()).get_uri()), 'files');
                    button.dockSetting = 'shortcut-files';
                    this._attachPlacesMenu(screen, button);
                }
                if (shortcuts.has('downloads')) {
                    const button = this._addDockShortcut(screen, 'Téléchargements', 'folder-download', iconSize,
                        () => openLocation(Gio.File.new_for_path(downloads).get_uri()));
                    button.dockSetting = 'shortcut-downloads';
                    this._attachDownloadsMenu(screen, button, downloads);
                }
                if (shortcuts.has('trash')) {
                    screen.trashButton = this._addDockShortcut(screen, () => this._trashDescription(), 'user-trash', iconSize,
                        () => openLocation('trash:///'));
                    screen.trashButton.dockSetting = 'shortcut-trash';
                    this._attachTrashMenu(screen, screen.trashButton);
                }
            }
        }
    };
}
