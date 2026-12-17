import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { getActorParent, removeActorFromParent } from 'gnome-extension-framework/ui';
import { createOverlayHolder } from 'gnome-extension-framework/ui';

const { START, CENTER, END } = Clutter.ActorAlign;
/** The nine positions of the setting, row by row from the top left. */
const POSITIONS = [[CENTER, START], [START, START], [END, START], [START, CENTER], [CENTER, CENTER], [END, CENTER],
  [START, END], [CENTER, END], [END, END]];

type Moved = { banner: Clutter.Actor; parent: Clutter.Actor; index: number; container: St.Widget };

/**
 * "Position des notifications": puts the Shell notification banner in a full-screen holder aligned as the setting
 * says, and puts it back when g-os stops.
 */
export class NotificationPositionService implements Service {
  private readonly scope = new ResourceScope();
  private moved: Moved | null = null;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.scope.add(() => this.restore());
    this.settings.watch(['notification-position'], () => this.apply(), this.scope);
    this.apply();
  }

  stop(): void {
    this.scope.dispose();
  }

  private apply(): void {
    this.moved ??= this.move();
    if (!this.moved) return;
    const [x, y] = POSITIONS[this.settings.settings.get_int('notification-position')] ?? POSITIONS[0];
    this.moved.container.x_align = x;
    this.moved.container.y_align = y;
  }

  private move(): Moved | null {
    const banner = (Main.messageTray as any)._bannerBin as Clutter.Actor | undefined;
    const parent = banner?.get_parent();
    if (!banner || !parent) return null;
    const index = parent.get_children().indexOf(banner);
    const container = createOverlayHolder({ expand: true });
    if (!removeActorFromParent(banner, parent)) {
      container.destroy();
      return null;
    }
    container.add_child(banner);
    parent.insert_child_at_index(container, index);
    return { banner, parent, index, container };
  }

  private restore(): void {
    const moved = this.moved;
    this.moved = null;
    if (!moved) return;
    removeActorFromParent(moved.banner, moved.container);
    removeActorFromParent(moved.container, moved.parent);
    if (!getActorParent(moved.banner)) {
      try {
        moved.parent.insert_child_at_index(moved.banner, moved.index);
      } catch {
        // GNOME may already have disposed the original notification parent.
      }
    }
    moved.container.destroy();
  }
}
