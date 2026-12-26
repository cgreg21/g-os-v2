import GObject from 'gi://GObject';
import type Clutter from 'gi://Clutter';
import type St from 'gi://St';
import type { Area } from '../../core/models/backdrop-areas.ts';
import { placeOnWallpaper, WALLPAPER_LAYER } from '../../core/services/wallpaper-layers.ts';
import { RoundedBackdrop } from '../../core/services/rounded-backdrop.ts';
import { createBackdrop } from '../components/backdrop.ts';
import { fadeSteps, type Edge } from '../models/edge-fade.ts';

export interface FadeLook {
  readonly enabled: boolean;
  /** The blur at the edge of the screen. */
  readonly radius: number;
  /** How far it goes after the bar or the Dock, in pixels. */
  readonly reach: number;
}

/**
 * A blur that grows towards an edge of the screen, behind the bar or the Dock. It is on the wallpaper, under the desktop icons, the
 * widgets and the windows: what a window shows next to the bar stays sharp.
 */
export class EdgeFade {
  private layers: St.Widget[] = [];
  private shape = '';

  /** `shown`: the blur is as visible as this actor. */
  constructor(private readonly monitor: number, private readonly edge: Edge, private readonly shown?: Clutter.Actor) {}

  /** `strip`: what the bar or the Dock takes along the edge, in the coordinates of the stage. */
  sync(strip: Area, look: FadeLook): void {
    const steps = look.enabled ? fadeSteps(strip, this.edge, look.radius, look.reach) : [];
    const shape = JSON.stringify(steps);
    if (shape === this.shape) return;
    this.shape = shape;
    if (this.layers.length !== steps.length) {
      this.clear();
      this.layers = steps.map((_step, index) => this.createLayer(index, steps.length));
    }
    steps.forEach(({ area, radius, ramp }, index) => {
      const layer = this.layers[index]!;
      const blur = layer.get_effects()[0] as RoundedBackdrop;
      layer.set_position(area.x, area.y);
      layer.set_size(area.width, area.height);
      blur.blurRadius = radius;
      blur.ramp = ramp;
      blur.queue_repaint();
    });
  }

  destroy(): void {
    this.clear();
    this.shape = '';
  }

  private clear(): void {
    for (const layer of this.layers) layer.destroy();
    this.layers = [];
  }

  private createLayer(index: number, count: number): St.Widget {
    const layer = createBackdrop({ name: WALLPAPER_LAYER });
    const blur = new RoundedBackdrop();
    // Below 0: under every window, and above the blur that it covers.
    blur.level = index - count;
    blur.layers = count;
    layer.add_effect(blur);
    this.shown?.bind_property('opacity', layer, 'opacity', GObject.BindingFlags.SYNC_CREATE);
    placeOnWallpaper(layer, this.monitor);
    return layer;
  }
}
