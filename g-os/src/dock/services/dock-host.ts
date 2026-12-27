import { createTaskScheduler } from 'gnome-extension-framework/ui';
import Shell from 'gi://Shell';
import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';
import {ResourceScope, GOSCache} from 'gnome-extension-framework/runtime';
import {openLocation} from '../../core/services/apps.ts';
import type {DockDependencies} from '../models/dock-dependencies.ts';
import {withDockVisibility} from './dock-visibility.ts';
import {withDockMotion} from './dock-motion.ts';
import {withDockOrder} from './dock-order.ts';
import {withDockFolders} from './dock-folders.ts';
import {withDockFolderMenus} from './dock-folder-menus.ts';
import {withCoverFlow} from './cover-flow.ts';
import {withDockFolderGrids} from './dock-folder-grids.ts';
import {withDockFolderList} from './dock-folder-list.ts';
import {withDockPile} from './dock-pile.ts';
import {withDockSpread} from './dock-spread.ts';
import {withDockMenuPreparation} from './dock-menu-preparation.ts';
import {withDockRehearsal} from './dock-rehearsal.ts';
import {withDockWindowPreviews} from './dock-window-previews.ts';
import {withDockAppearance} from './dock-appearance.ts';
import {withDockMagnification} from './dock-magnification-host.ts';
import {withDockMenus} from './dock-menus.ts';
import {withDockDownloads} from './dock-downloads.ts';
import {withDockActivity} from './dock-activity.ts';
import {withDockGeometry} from './dock-geometry.ts';
import {withDockShortcuts} from './dock-shortcuts.ts';
import {withDockWidgetInstances} from './dock-widget-instances.ts';
import {withDockBuild} from './dock-build.ts';
import {withDockAppButton} from './dock-app-button.ts';
import {withDockScreens} from './dock-screens.ts';
import {withDockGlide} from './dock-glide.ts';
import {withDockSettings} from '../models/dock-settings.ts';

/**
 * State shared by the parts of the Dock. Each part (dock*.ts) adds its methods to this class; they reach the
 * rest of g-os only through the services given to the constructor.
 */
class DockHostBase {
    [key: string]: any;
    readonly _scope = new ResourceScope();
    readonly _tasks = createTaskScheduler();
    _screens: any[] = [];
    /** The size of the icons that fitted last, by length of screen: one that turns goes from one to the other. */
    readonly _dockIconSizes = new Map<number, number>();
    readonly _appSystem = Shell.AppSystem.get_default();
    readonly _favorites = AppFavorites.getAppFavorites();
    readonly _cache = new GOSCache(256, 5 * 60 * 1000);
    readonly _activeTransfers = new Map();
    readonly _attentionWindows = new Map();
    readonly _dockCoverageWindows = new Map();
    readonly _launcherEntries = new Map();
    readonly _runningAppSignals = new Map();
    readonly _workspacesShortcutButtons = new Set();
    _dockDrops = 0;
    _dbusSubscriptions: number[] = [];
    _activityRevision = 0;
    _trashCount: number | null = null;

    constructor(deps: DockDependencies) {
        this._deps = deps;
        this._settings = deps.settings.settings;
        this._dir = deps.extension.dir;
        this._layout = deps.layout;
        this._desktop = deps.desktop;
        this._focus = deps.focus;
        this._notificationService = deps.notifications;
        this._instances = deps.instances;
        this._catalog = deps.catalog;
        this._factory = deps.factory;
        this._manager = deps.manager;
    }

    _connect(object, signal, callback) {
        const id = object.connect(signal, callback);
        this._scope.add(() => object.disconnect(id));
    }

    _openLocation(uri) {
        openLocation(uri);
    }

}

const DockHostClass: any = [withDockVisibility, withDockMotion, withDockOrder, withDockFolders, withDockFolderMenus, withDockFolderGrids, withDockFolderList, withCoverFlow,
    withDockPile, withDockSpread,
    withDockMenuPreparation, withDockRehearsal, withDockWindowPreviews, withDockAppearance, withDockMagnification, withDockMenus, withDockDownloads, withDockActivity, withDockGeometry,
    withDockShortcuts, withDockWidgetInstances, withDockBuild, withDockAppButton, withDockScreens,
    withDockSettings, withDockGlide].reduce<any>((base, part: any) => part(base), DockHostBase);

export type DockHost = DockHostBase;

export function createDockHost(deps: DockDependencies): DockHost {
    return new DockHostClass(deps);
}

