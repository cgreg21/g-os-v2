import type Clutter from 'gi://Clutter';
import Graphene from 'gi://Graphene';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { WorkspaceBackground } from 'resource:///org/gnome/shell/ui/workspace.js';
import { clamp } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { aroundCard, shownArea } from '../models/desktop-reach.ts';

/**
 * The overview opens from the whole screen, and closes to it. GNOME only takes the work area with it: with a floating bar and
 * a Dock, the wallpaper behind them left at the first frame, and came back at the last one.
 */
export class DesktopReachService implements Service {
  private injections = new InjectionManager();
  /** The wallpapers of the overview, which GNOME makes again at each opening, with the signal that follows them. */
  private readonly followed = new Map<any, number>();

  start(): void {
    const service = this;
    this.injections.overrideMethod(WorkspaceBackground.prototype as any, '_updateRoundedClipBounds', () => function (this: any) {
      service.follow(this);
      reach(this);
    } as any);
  }

  stop(): void {
    this.injections.clear();
    this.injections = new InjectionManager();
    for (const [background, signal] of this.followed) {
      const { _bin: card } = background;
      card.disconnect(signal);
      card.remove_clip();
      card.clip_to_allocation = true;
      background._updateRoundedClipBounds();
    }
    this.followed.clear();
  }

  private follow(background: any): void {
    if (this.followed.has(background)) return;
    this.followed.set(background, background._bin.connect('notify::allocation', () => reach(background)));
    background.connect('destroy', () => this.followed.delete(background));
  }
}

/** Shows the wallpaper of a workspace past its work area, less and less as the overview opens. */
function reach(background: any): void {
  const { _bin: card, _bgManager: manager, _monitorIndex: index, _workarea: workArea } = background;
  const screen = Main.layoutManager.monitors[index];
  if (!manager || !screen) return;
  // The state of the overview and not the one of the workspace, which is the same on the desktop and above the applications.
  const opened = clamp((Main.overview as any)._overview?.controls?._stateAdjustment.value ?? 1, 0, 1);
  // Another workspace would show past its side, over this one.
  const active = background.get_parent()?.metaWorkspace?.active ?? true;
  const shown = shownArea(screen, workArea, active ? 1 - opened : 0);
  const bounds = new Graphene.Rect();
  bounds.init(shown.x, shown.y, shown.width, shown.height);
  manager.backgroundActor.content.set_rounded_clip_bounds(bounds);
  const { width, height } = card as Clutter.Actor;
  if (!card.has_allocation() || width <= 0 || height <= 0) return;
  const { x, y, width: across, height: down } = aroundCard(shown, screen, workArea, { width, height });
  card.clip_to_allocation = false;
  card.set_clip(x, y, across, down);
}
