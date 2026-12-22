import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ResourceScope} from 'gnome-extension-framework/runtime';

/**
 * While the Dock runs, the overview dash is hidden, favorites are not left out of the application grid, and
 * folders come first in it. Everything is put back by the returned scope.
 */
export function patchOverview(host): ResourceScope {
    const scope = new ResourceScope();
    const overview = Main.overview as any;
    scope.connect(overview, 'showing', () => host._setDockReservationsRegistered(false));
    scope.connect(overview, 'hidden', () => {
        host._positionDock(false);
        host._setDockReservationsRegistered(true);
        host._syncWorkspacesShortcuts();
    });
    const dash = overview.dash;
    if (!dash?.showAppsButton)
        return scope;
    dash.hide();
    scope.add(() => dash.show());
    scope.connect(dash.showAppsButton, 'notify::checked', () => host._syncWorkspacesShortcuts());
    const appDisplay = overview._overview?.controls?.appDisplay;
    if (typeof appDisplay?._loadApps !== 'function')
        return scope;
    const loadApps = appDisplay._loadApps;
    const loadAppsOverride = (...args) => {
        const favorites = appDisplay._appFavorites;
        const favoriteFilter = Object.create(favorites);
        favoriteFilter.isFavorite = () => false;
        appDisplay._appFavorites = favoriteFilter;
        try {
            return loadApps.apply(appDisplay, args);
        } finally {
            appDisplay._appFavorites = favorites;
        }
    };
    appDisplay._loadApps = loadAppsOverride;
    scope.add(() => {
        if (appDisplay._loadApps === loadAppsOverride)
            appDisplay._loadApps = loadApps;
    });
    if (typeof appDisplay._compareItems === 'function') {
        const compareItems = appDisplay._compareItems;
        const compareOverride = (first, second) => {
            const firstIsFolder = Boolean(first.has_style_class_name?.('app-folder'));
            const secondIsFolder = Boolean(second.has_style_class_name?.('app-folder'));
            if (firstIsFolder !== secondIsFolder)
                return firstIsFolder ? -1 : 1;
            return String(first.name ?? '').localeCompare(String(second.name ?? ''), undefined, {sensitivity: 'base', numeric: true});
        };
        appDisplay._compareItems = compareOverride;
        scope.add(() => {
            if (appDisplay._compareItems === compareOverride)
                appDisplay._compareItems = compareItems;
        });
    }
    return scope;
}
