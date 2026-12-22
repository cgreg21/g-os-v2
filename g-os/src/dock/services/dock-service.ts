import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {LifecycleScope, ResourceScope, connectGObjectSignal} from 'gnome-extension-framework/runtime';
import type {Service} from '../../app/service.ts';
import type {ExtensionInfo} from '../../core/services/tokens.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {Screen, ScreensService} from '../../core/services/screens-service.ts';
import type {LayoutService} from '../../core/services/layout-service.ts';
import type {FocusService} from '../../core/services/focus-service.ts';
import type {DesktopToggleService} from '../../core/services/desktop-toggle-service.ts';
import type {NotificationSourcesService} from '../../core/services/notification-sources-service.ts';
import type {ClockService} from '../../core/services/clock-service.ts';
import type {WidgetInstancesService} from '../../widget-system/services/instances-service.ts';
import type {WidgetCatalogService} from '../../widget-system/services/catalog-service.ts';
import type {WidgetFactory} from '../../widget-system/services/widget-factory.ts';
import type {WidgetManagerBridge} from '../../widget-system/models/manager-bridge.ts';
import type {WidgetApiExtensions} from '../../widget-system/models/api-extensions.ts';
import {launcherIcon} from '../../core/services/apps.ts';
import {createDockHost, type DockHost} from './dock-host.ts';
import {patchOverview} from './dock-overview.ts';
import {desktopFolderIconName} from '../../desktop-icons/services/items.ts';
import { createDockTooltip } from '../components/dock-tooltip.ts';

/** Adds a shortcut to the Dock being built: name, icon, action and a stable focus key. */
export type AddShortcut = (name: string, iconName: string, open: () => void, focusKey: string) => void;

const DOCK_KEYS = ['dock-*', 'show-dock', 'reserve-dock-space', 'show-dock-shortcuts', 'shortcut-*', 'show-running-apps', 'icon-size'];
const geometry = (screens: readonly Screen[]) => JSON.stringify(screens.map(({id, index, x, y, width, height}) => [id, index, x, y, width, height]));

/**
 * The Dock: one per monitor, with applications, shortcuts, folders, stacks and widgets. Its parts are the
 * dock*.ts files, joined in DockHost; this service connects them to the Shell and to the other services.
 */
export class DockService implements Service {
    private scope = new ResourceScope();
    private host: DockHost | undefined;
    private shape = '';
    private locationShortcuts: ((add: AddShortcut) => void) | undefined;

    constructor(
        private readonly extension: ExtensionInfo,
        private readonly settings: SettingsService,
        private readonly screens: ScreensService,
        private readonly layout: LayoutService,
        private readonly focus: FocusService,
        private readonly desktop: DesktopToggleService,
        private readonly notifications: NotificationSourcesService,
        private readonly clock: ClockService,
        private readonly instances: WidgetInstancesService,
        private readonly catalog: WidgetCatalogService,
        private readonly factory: WidgetFactory,
        private readonly manager: WidgetManagerBridge,
        private readonly extensions: WidgetApiExtensions,
    ) {}

    start(): void {
        const host = createDockHost({extension: this.extension, settings: this.settings, layout: this.layout, focus: this.focus,
            desktop: this.desktop, notifications: this.notifications, instances: this.instances, catalog: this.catalog,
            factory: this.factory, manager: this.manager, extensions: this.extensions});
        this.host = host;
        host._locationShortcuts = (screen: unknown, iconSize: number) => this.locationShortcuts?.((name, iconName, open, focusKey) => {
            const button = host._addDockShortcut(screen, name, iconName, iconSize, open, focusKey);
            button.dockFocusKey = focusKey;
        });
        host._desktopFolderIconName = desktopFolderIconName;
        const scope = this.scope;
        host._startLauncherTracking();
        this.trackWindows(host, scope);
        this.watchSettings(host, scope);
        connectGObjectSignal(host._favorites, 'changed', () => host._queueDockRebuild(), scope);
        connectGObjectSignal(host._appSystem, 'app-state-changed', (_system: unknown, app: unknown) => host._handleAppStateChanged(app), scope);
        connectGObjectSignal(host._appSystem, 'installed-changed', () => {
            host._normalizeDockAppFolders();
            host._queueDockRebuild();
        }, scope);
        scope.add(this.focus.focus.subscribe(() => host._updateDockActiveApp()));
        scope.add(this.desktop.desktopShown.subscribe(() => host._updateDesktopButtons()));
        scope.add(this.notifications.revision.subscribe(() => host._updateNotificationCounts()));
        scope.add(this.catalog.loaded.subscribe(() => host._queueDockRebuild()));
        scope.add(this.instances.instances.subscribe(() => host._queueDockRebuild()));
        connectGObjectSignal(this.clock.full!, 'notify::clock', () => host._updateDockWidgets(), scope);
        scope.add(this.screens.screens.subscribe((screens) => {
            if (geometry(screens) !== this.shape) host._tasks.idle('dock-screens', () => this.rebuild());
        }));
        const overview = patchOverview(host);
        scope.add(() => overview.dispose());
        this.provideWidgetParts(host, scope);
        // Build after GNOME Shell completes the enable/startup layout pass.
        host._tasks.idle('dock-screens', () => this.rebuild());
    }

    stop(): void {
        const host = this.host;
        this.scope.dispose();
        this.scope = new ResourceScope();
        this.host = undefined;
        if (!host)
            return;
        host._tasks.destroy();
        host._scope.dispose();
        host._destroyDockScreens();
        host._stopTrashTracking();
        for (const window of [...host._attentionWindows.keys()])
            host._forgetAttentionWindow(window);
        host._disconnectDockCoverageWindows();
        host._syncRunningAppSignals([]);
        host._syncWorkspaceSignals(null);
        for (const name of ['_dockRebuildSource', '_transferIndicatorSource', '_dockCoverageSource']) {
            if (host[name])
                GLib.source_remove(host[name]);
            host[name] = 0;
        }
        for (const id of host._deferredDockDrops)
            GLib.source_remove(id);
        host._deferredDockDrops.clear();
        for (const id of host._dbusSubscriptions)
            Gio.DBus.session.signal_unsubscribe(id);
        if (host._unityOwner)
            Gio.bus_unown_name(host._unityOwner);
        host._cache.clear();
    }

    /** Lets the desktop icons add their location shortcuts (home, drives) to the Dock. */
    setLocationShortcuts(add: (addShortcut: AddShortcut) => void, scope: ResourceScope): void {
        this.locationShortcuts = add;
        this.host?._queueDockRebuild();
        scope.add(() => {
            if (this.locationShortcuts === add)
                this.locationShortcuts = undefined;
            this.host?._queueDockRebuild();
        });
    }

    /** Closes the window previews opened from the Dock (before the window switcher shows). */
    closeWindowPreviews(): void {
        for (const screen of this.host?._screens ?? []) {
            for (const button of screen.appButtons ?? [])
                button.windowPreview?.close();
        }
    }

    /** Rebuilds the Dock content at the next idle (a location appeared or went away). */
    queueRebuild(): void {
        this.host?._queueDockRebuild();
    }

    private rebuild(): void {
        this.shape = geometry(this.screens.screens.get());
        this.host?._rebuildDockScreens();
        this.host?._updateDockActiveApp();
    }

    private trackWindows(host: DockHost, scope: ResourceScope): void {
        for (const name of ['window-demands-attention', 'window-marked-urgent'])
            connectGObjectSignal(global.display, name, (_display: unknown, window: unknown) => host._trackAttentionWindow(window), scope);
        for (const actor of global.get_window_actors()) {
            const window: any = actor.meta_window;
            if (window.demands_attention || window.urgent)
                host._trackAttentionWindow(window);
        }
        connectGObjectSignal(global.display, 'window-created', (_display: unknown, window: unknown) => {
            host._trackDockCoverageWindow(window);
            host._queueDockCoverageUpdate();
        }, scope);
        connectGObjectSignal(global.display, 'in-fullscreen-changed', () => {
            for (const screen of host._screens) {
                if (screen.monitor.inFullscreen)
                    host._hideDock(screen, true);
                else
                    host._revealDock(screen);
            }
            host._updateDockCoverage();
        }, scope);
        connectGObjectSignal(global.stage, 'notify::key-focus', () => {
            for (const screen of host._screens) {
                if (host._dockHasFocus(screen))
                    host._revealDock(screen);
                else
                    host._queueDockHide(screen);
            }
        }, scope);
        connectGObjectSignal(global.workspace_manager, 'active-workspace-changed', () => {
            if (this.settings.bool('dock-current-workspace'))
                host._queueDockRebuild();
            host._updateDockCoverage();
        }, scope);
    }

    private watchSettings(host: DockHost, scope: ResourceScope): void {
        this.settings.watch(DOCK_KEYS, (key) => {
            if (key === 'dock-launcher-icon-name' || key === 'dock-launcher-icon-file') {
                const icon = launcherIcon(this.settings.settings, 'dock', this.extension.dir);
                for (const screen of host._screens) {
                    const launcher = screen.dock?.get_children().find((child: any) => child.dockFocusKey === 'shortcut:applications');
                    if (launcher)
                        launcher.get_child().gicon = icon;
                }
                return;
            }
            host._queueDockSettings(key);
        }, scope);
        // The Dock sits under the panel: its position follows the panel height and the gap of a floating panel.
        this.settings.watch(['panel-height', 'panel-floating', 'panel-edge-margin'], () => {
            host._positionDock();
            host._refitDocks();
        }, scope);
    }

    private provideWidgetParts(host: DockHost, scope: ResourceScope): void {
        this.extensions.provide('tooltip', (screen, actor: any, title, options) => {
            if (!screen) {
                // A tooltip of a surface outside the Dock: it gets the same lifecycle as a Dock screen, so its
                // signals are released with the actor.
                const lifecycle = new LifecycleScope();
                const tooltip = createDockTooltip();
                Main.layoutManager.addTopChrome(tooltip);
                lifecycle.add(() => tooltip.destroy());
                actor.connect('destroy', () => lifecycle.destroy());
                screen = {
                    position: 0, tooltip, lifecycle,
                    get monitor() { return Main.layoutManager.findMonitorForActor(actor) ?? Main.layoutManager.primaryMonitor; },
                };
            }
            host._attachTooltip(screen, actor, title, options ?? {});
        }, scope);
        this.extensions.provide('dockBuiltin', (type, context: any, instance) =>
            host._addDockWidget(context.screen, type, context.iconSize, context.iconPadding, instance), scope);
    }
}
