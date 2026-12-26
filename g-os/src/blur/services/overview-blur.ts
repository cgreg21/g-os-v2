import Shell from 'gi://Shell';
import St from 'gi://St';
import { BackgroundManager } from 'resource:///org/gnome/shell/ui/background.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { backdropsPaused } from '../../core/services/backdrop-registry.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { wallpaperCopies } from '../../common/services/wallpaper-copies.ts';

const EFFECT = 'g-os-overview-blur';

/**
 * "Fond d'écran flouté": a blurred wallpaper behind the overview, made as on the lock screen of GNOME. It only exists
 * while the overview is open, and the effect keeps its picture, so it is blurred once.
 */
export class OverviewBlur {
  private readonly scope = new ResourceScope();
  private boxes: St.Widget[] = [];
  /**
   * Holds the place of the wallpapers, always shown: with a new first child at each opening, the overview would no longer
   * be the first one, and the Shell would style again everything in it.
   */
  private readonly layer = new St.Widget();

  constructor(private readonly settings: SettingsService) {
    Main.layoutManager.overviewGroup.insert_child_at_index(this.layer, 0);
    this.scope.connect(Main.overview, 'showing', () => this.sync());
    this.scope.connect(Main.overview, 'hidden', () => this.clear());
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => {
      this.clear();
      this.sync();
    });
    // The overview is open when the session starts.
    this.sync();
  }

  sync(): void {
    if (!this.settings.bool('overview-blur') || backdropsPaused() || !Main.overview.visible) return this.clear();
    if (!this.boxes.length) this.boxes = Main.layoutManager.monitors.map((monitor) => this.wallpaperOf(monitor));
    const radius = this.settings.int('overview-blur-radius') * St.ThemeContext.get_for_stage(global.stage).scale_factor;
    const brightness = this.settings.int('overview-blur-brightness') / 100;
    for (const box of this.boxes) Object.assign(box.get_effect(EFFECT) as Shell.BlurEffect, { radius, brightness });
  }

  destroy(): void {
    this.scope.dispose();
    this.clear();
    this.layer.destroy();
  }

  private wallpaperOf({ x, y, width, height, index }: (typeof Main.layoutManager.monitors)[number]): St.Widget {
    const box = new St.Widget({ x, y, width, height });
    box.add_effect_with_name(EFFECT, new Shell.BlurEffect());
    wallpaperCopies.set(box, null);
    wallpaperCopies.set(box, new BackgroundManager({ container: box, monitorIndex: index, controlPosition: false }));
    this.layer.add_child(box);
    return box;
  }

  private clear(): void {
    for (const box of this.boxes.splice(0)) {
      wallpaperCopies.get(box)?.destroy();
      wallpaperCopies.delete(box);
      box.destroy();
    }
  }
}
