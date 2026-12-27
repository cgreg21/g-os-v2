import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { getAppFavorites } from 'resource:///org/gnome/shell/ui/appFavorites.js';
import type { NamedWorkspace } from '../../common/models/workspace-names.ts';

type Pinned = readonly string[];

/**
 * Gives a workspace its own pinned applications. They take the place of those of GNOME while it is in use, so that the
 * Dock, the menus of the applications and Super+1 to 9 all follow; the setting of GNOME itself is not touched.
 * Returns what to call when the workspace, or its list, changed.
 */
export function pinPerWorkspace(
  injections: InjectionManager, inUse: () => NamedWorkspace | undefined, find: (id: number) => NamedWorkspace | undefined,
  write: (workspace: NamedWorkspace, apps: Pinned) => void,
): () => void {
  const favorites = getAppFavorites() as any;
  /** The workspace whose change is undone, which may not be in use any more: null for the list of GNOME. */
  let undone: { readonly id: number | null } | undefined;
  /** The workspace whose list is shown, if it has one. */
  const owner = (): (NamedWorkspace & { readonly apps: Pinned }) | null => {
    const workspace = !undone ? inUse() : undone.id === null ? undefined : find(undone.id);
    return workspace?.apps ? { ...workspace, apps: workspace.apps } : null;
  };
  const override = (method: string, replacement: (this: any, original: (...args: any[]) => any, ...args: any[]) => any) =>
    injections.overrideMethod(Object.getPrototypeOf(favorites), method, (original: any) => function (this: any, ...args: any[]) {
      return replacement.call(this, original.bind(this), ...args);
    } as any);
  const lookup = (id: string) => {
    const app = favorites._appSystem.lookup_app(id);
    return app && favorites._parentalControlsManager.shouldShowApp(app.app_info) ? app : null;
  };
  const save = (workspace: NamedWorkspace, apps: Pinned): true => {
    write(workspace, apps);
    favorites._updateFavorites();
    return true;
  };

  override('reload', function (original) {
    const own = owner();
    if (!own) return original();
    this._favorites = Object.fromEntries(own.apps.map(lookup).filter(Boolean).map((app) => [app.get_id(), app]));
  });
  override('_addFavorite', function (original, id: string, position: number) {
    const own = owner();
    if (!own) return original(id, position);
    if (this.isFavorite(id) || !lookup(id)) return false;
    const ids: string[] = this._getIds();
    ids.splice(position === -1 ? ids.length : position, 0, id);
    return save(own, ids);
  });
  override('_removeFavorite', function (original, id: string) {
    const own = owner();
    if (!own) return original(id);
    return this.isFavorite(id) && save(own, this._getIds().filter((other: string) => other !== id));
  });
  // GNOME takes the application out, then puts it back: the grid of the applications was made again twice, during a drop.
  override('moveFavoriteToPos', function (original, id: string, position: number) {
    if (!this.isFavorite(id)) return original(id, position);
    const ids: string[] = this._getIds().filter((other: string) => other !== id);
    ids.splice(position === -1 ? ids.length : position, 0, id);
    const own = owner();
    if (own) save(own, ids);
    else global.settings.set_strv('favorite-apps', ids);
  });
  override('_showNotification', function (original, title: string, body: string | null, undo: () => void) {
    const id = owner()?.id ?? null;
    original(title, body, () => {
      // The workspace may have lost its list since.
      if (id !== null && !find(id)?.apps) return;
      undone = { id };
      this.reload();
      undo();
      undone = undefined;
      this._updateFavorites();
    });
  });
  return () => favorites._updateFavorites();
}
