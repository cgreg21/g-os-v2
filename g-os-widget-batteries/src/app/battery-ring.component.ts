import {
  Component, connectStCairoDraw, effect, input, type CairoDrawHandle, type StCairoContext,
} from 'gnome-extension-framework/runtime';
import { parseColor, type Rgba } from './ring-colors.ts';

/** The St drawing area of the ring. */
interface DrawingAreaLike {
  queue_repaint(): void;
  connect(signal: 'repaint', callback: (...args: unknown[]) => unknown): number;
  disconnect(handlerId: number): void;
  get_context(): StCairoContext;
  get_surface_size(): readonly [number, number];
}

/** A circle of charge from 0 to 100 %, drawn on a St drawing area. */
@Component({ selector: 'g-os-battery-ring', templateUrl: './battery-ring.component.gtpl' })
export class BatteryRingComponent {
  readonly value = input(0);
  readonly size = input(56);
  readonly tint = input('#30d158');
  readonly track = input('#ffffff');
  private drawing: CairoDrawHandle | null = null;

  readonly refs = {
    area: (area: DrawingAreaLike) => {
      this.drawing = connectStCairoDraw(area as never, (context, width, height) => this.draw(context, width, height));
    },
  };

  constructor() {
    // Redraw when the value or a colour changes.
    effect(() => {
      this.value();
      this.tint();
      this.track();
      this.drawing?.queueDraw();
    });
  }

  private draw(context: StCairoContext, width: number, height: number): void {
    const centreX = width / 2;
    const centreY = height / 2;
    const radius = Math.max(1, Math.min(width, height) / 2 - 4);
    const lineWidth = Math.max(2, radius * 0.16);
    const start = -Math.PI / 2;
    const track: Rgba = parseColor(this.track());
    const tint: Rgba = parseColor(this.tint());
    const fraction = Math.max(0, Math.min(100, Number(this.value()) || 0)) / 100;

    context.save();
    context.setLineWidth(lineWidth);
    context.setSourceRGBA(track.red, track.green, track.blue, 0.2 * track.alpha);
    context.arc(centreX, centreY, radius, 0, Math.PI * 2);
    context.stroke();
    if (fraction > 0) {
      context.setSourceRGBA(tint.red, tint.green, tint.blue, tint.alpha);
      context.arc(centreX, centreY, radius, start, start + Math.PI * 2 * fraction);
      context.stroke();
    }
    context.restore();
  }
}
