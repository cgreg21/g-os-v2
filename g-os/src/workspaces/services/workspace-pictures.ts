import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { BackgroundManager } from 'resource:///org/gnome/shell/ui/background.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Workspace } from 'resource:///org/gnome/shell/ui/workspace.js';
import * as Animation from 'resource:///org/gnome/shell/ui/workspaceAnimation.js';
import { wallpaperCopies } from '../../common/services/wallpaper-copies.ts';

const SCHEMA = 'org.gnome.desktop.background';

/** The part of GNOME that gives a picture to its wallpapers: one for each picture of a workspace. */
interface Source {
  _overrideImage: string | null;
  getBackground(monitor: number): Meta.Background;
  destroy(): void;
}

/** Outside the class: locking the screen stops the extension, and the wallpaper has to be the same after it. */
const sources = new Map<string, Source>();
/** The picture of each wallpaper drawn; none for the ordinary one. */
const drawn = new WeakMap<object, string>();

/** Those of the desktop first. */
const desktops = (): any[] => [...((Main.layoutManager as any)._bgManagers ?? []), ...wallpaperCopies.values()];

/**
 * Draws the picture of each workspace in place of the wallpaper: on the desktop, while the workspaces slide, and in the
 * overview. The wallpaper set in GNOME is not touched.
 */
export class WorkspacePictures {
  /** The workspace of each wallpaper that is drawn for one only: those of the overview, and of the slide. */
  private readonly owners = new WeakMap<object, Meta.Workspace>();
  /** The workspace whose wallpaper is being made. */
  private making: Meta.Workspace | null = null;

  /** `pictureOf` gives the address of the picture of a workspace, or an empty text. */
  constructor(private readonly injections: InjectionManager, private readonly pictureOf: (workspace: Meta.Workspace) => string) {
    const pictures = this;
    const during = (workspaceOf: (self: any, args: any[]) => Meta.Workspace | null) => (original: any) => function (this: any, ...args: any[]) {
      pictures.making = workspaceOf(this, args);
      try {
        return original.apply(this, args);
      } finally {
        pictures.making = null;
      }
    } as any;
    this.injections.overrideMethod(Workspace.prototype as any, '_init', during((_self, [workspace]) => workspace));
    this.injections.overrideMethod((Animation as any).WorkspaceBackground.prototype, '_createBackground', during((self) => self._workspace));
    this.injections.overrideMethod(BackgroundManager.prototype as any, '_createBackgroundActor', (original: any) => function (this: any) {
      if (pictures.making) pictures.owners.set(this, pictures.making);
      const ordinary = this._backgroundSource;
      const picture = pictures.pictureFor(this);
      this._backgroundSource = picture ? pictures.source(picture, ordinary) : ordinary;
      try {
        const actor = original.call(this);
        drawn.set(actor, picture);
        return actor;
      } finally {
        this._backgroundSource = ordinary;
      }
    } as any);
  }

  /** Draws the desktops again if their picture changed: at once behind the slide of the workspaces, with a fade otherwise. */
  sync(atOnce: boolean): void {
    for (const manager of desktops()) {
      const before = manager.backgroundActor;
      const next = manager._newBackgroundActor ?? before;
      if ((drawn.get(next) ?? '') === this.pictureFor(manager)) continue;
      manager._updateBackgroundActor();
      if (atOnce && manager.backgroundActor !== before && !wallpaperCopies.has(manager._container)) before.destroy();
    }
  }

  /** Reads the pictures ahead, so that they are there when their workspace is entered, and lets go of the others. */
  prepare(pictures: readonly string[]): void {
    const ordinary = desktops()[0]?._backgroundSource;
    for (const [picture, source] of sources) {
      if (pictures.includes(picture)) continue;
      source.destroy();
      sources.delete(picture);
    }
    if (ordinary) for (const picture of pictures) if (this.isThere(picture)) this.source(picture, ordinary).getBackground(0);
  }

  /** To call once the methods of GNOME are back: gives its wallpaper back to the desktop. */
  static release(): void {
    for (const manager of desktops()) if (drawn.get(manager._newBackgroundActor ?? manager.backgroundActor)) manager._updateBackgroundActor();
    for (const source of sources.values()) source.destroy();
    sources.clear();
  }

  private pictureFor(manager: any): string {
    const desktop = manager._container === (Main.layoutManager as any)._backgroundGroup || wallpaperCopies.has(manager._container);
    // The other screens may not be part of the workspaces.
    if (desktop && Meta.prefs_get_workspaces_only_on_primary() && manager._monitorIndex !== Main.layoutManager.primaryIndex) return '';
    const workspace = desktop ? global.workspace_manager.get_active_workspace() : this.owners.get(manager);
    const picture = workspace ? this.pictureOf(workspace) : '';
    return this.isThere(picture) ? picture : '';
  }

  /** A picture that was moved or deleted leaves its place to the ordinary wallpaper. */
  private isThere(picture: string): boolean {
    return picture !== '' && Gio.File.new_for_uri(picture).get_path() !== null && Gio.File.new_for_uri(picture).query_exists(null);
  }

  private source(picture: string, ordinary: any): Source {
    let source = sources.get(picture);
    if (!source) {
      source = new ordinary.constructor(Main.layoutManager, SCHEMA) as Source;
      source._overrideImage = Gio.File.new_for_uri(picture).get_path();
      sources.set(picture, source);
    }
    return source;
  }
}
