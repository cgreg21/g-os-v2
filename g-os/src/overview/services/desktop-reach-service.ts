import Clutter from 'gi://Clutter';
import Graphene from 'gi://Graphene';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { LayoutManager } from 'resource:///org/gnome/shell/ui/layout.js';
import { WorkspaceBackground } from 'resource:///org/gnome/shell/ui/workspace.js';
import { clamp, ResourceScope } from 'gnome-extension-framework/runtime';
import { animationsEnabled } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { aroundCard, itemsShown, shownArea } from '../models/desktop-reach.ts';
import { revealItems, takeDesktops } from './desktop-pictures.ts';

/** The name of the actor that shows the desktop as it was. */
const PICTURE = 'g-os-desktop-picture';

/**
 * The overview opens from the whole screen, and closes to it. GNOME only takes the work area with it: with a floating bar and
 * a Dock, the wallpaper behind them left at the first frame, and came back at the last one. So did the widgets and the icons
 * of the desktop: a picture of them goes with the wallpaper, and fades; they appear again once the desktop is back.
 */
export class DesktopReachService implements Service {
  private injections = new InjectionManager();
  /** The wallpapers of the overview, which GNOME makes again at each opening, with the signal that follows them. */
  private readonly followed = new Map<any, number>();
  private scope = new ResourceScope();
  private desktops: Clutter.Content[] | null = null;
  private endReveal = (): void => {};

  start(): void {
    const service = this;
    this.injections.overrideMethod(WorkspaceBackground.prototype as any, '_updateRoundedClipBounds', () => function (this: any) {
      service.follow(this);
      service.reach(this);
    } as any);
    this.injections.overrideMethod(LayoutManager.prototype as any, 'showOverview', (original: any) => function (this: any) {
      // The desktop is still there, for the last time.
      if (!this._inOverview && !this._startingUp) service.keepDesktops();
      original.call(this);
    } as any);
    // Once the overview is open, the picture grows old: the time changes, and so do the files.
    this.scope.connect(Main.overview, 'shown', () => this.forgetDesktops());
    this.scope.connect(Main.overview, 'hidden', () => {
      // A gesture given up on its way: the picture has already brought them back.
      const back = this.desktops !== null;
      this.forgetDesktops();
      this.endReveal();
      // The desktop stays hidden when the overview is opened again meanwhile.
      if (!back && global.window_group.visible && animationsEnabled()) this.endReveal = revealItems();
    });
  }

  stop(): void {
    this.scope.dispose();
    this.scope = new ResourceScope();
    this.endReveal();
    this.forgetDesktops();
    this.injections.clear();
    this.injections = new InjectionManager();
    for (const [background, signal] of this.followed) {
      const { _bin: card } = background;
      card.disconnect(signal);
      card.remove_clip();
      card.clip_to_allocation = true;
      background._updateRoundedClipBounds();
      pictureIn(background)?.destroy();
    }
    this.followed.clear();
  }

  private follow(background: any): void {
    if (this.followed.has(background)) return;
    this.followed.set(background, background._bin.connect('notify::allocation', () => this.reach(background)));
    background.connect('destroy', () => this.followed.delete(background));
  }

  private keepDesktops(): void {
    this.endReveal();
    this.desktops = animationsEnabled() ? takeDesktops() : null;
  }

  private forgetDesktops(): void {
    this.desktops = null;
    for (const background of this.followed.keys()) this.reach(background);
  }

  /** Shows the desktop of a workspace as it was, then less and less of it as the overview opens. */
  private reach(background: any): void {
    const opened = openedPart();
    // Another workspace would show past its side, over this one.
    const active = background.get_parent()?.metaWorkspace?.active ?? true;
    showWallpaper(background, active ? 1 - opened : 0);
    showItems(background, active ? this.desktops?.[background._monitorIndex] ?? null : null, itemsShown(opened));
  }
}

/** The state of the overview and not the one of a workspace, which is the same on the desktop and above the applications. */
const openedPart = (): number => clamp((Main.overview as any)._overview?.controls?._stateAdjustment.value ?? 1, 0, 1);

const pictureIn = (background: any): Clutter.Actor | undefined =>
  background._backgroundGroup.get_children().find((actor: Clutter.Actor) => actor.name === PICTURE);

/** The picture has the wallpaper too: as it fades, only what is on the wallpaper is seen to leave. */
function showItems(background: any, desktop: Clutter.Content | null, share: number): void {
  let picture = pictureIn(background);
  if (!picture) {
    if (!desktop) return;
    picture = new Clutter.Actor({ name: PICTURE, x_expand: true, y_expand: true });
    background._backgroundGroup.add_child(picture);
  }
  if (picture.content !== desktop) picture.set_content(desktop);
  picture.opacity = desktop ? Math.round(255 * share) : 0;
}

/** Shows the wallpaper of a workspace past its work area: `share` goes from 1, the whole screen, to 0. */
function showWallpaper(background: any, share: number): void {
  const { _bin: card, _bgManager: manager, _monitorIndex: index, _workarea: workArea } = background;
  const screen = Main.layoutManager.monitors[index];
  if (!manager || !screen) return;
  const shown = shownArea(screen, workArea, share);
  const bounds = new Graphene.Rect();
  bounds.init(shown.x, shown.y, shown.width, shown.height);
  manager.backgroundActor.content.set_rounded_clip_bounds(bounds);
  const { width, height } = card as Clutter.Actor;
  if (!card.has_allocation() || width <= 0 || height <= 0) return;
  const { x, y, width: across, height: down } = aroundCard(shown, screen, workArea, { width, height });
  card.clip_to_allocation = false;
  card.set_clip(x, y, across, down);
}
