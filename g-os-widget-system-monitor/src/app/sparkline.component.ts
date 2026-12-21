import {
  Component, connectStCairoDraw, effect, input, type CairoDrawHandle, type StCairoContext,
} from 'gnome-extension-framework/runtime';

/** The St drawing area of the curve. */
interface DrawingAreaLike {
  queue_repaint(): void;
  connect(signal: 'repaint', callback: (...args: unknown[]) => unknown): number;
  disconnect(handlerId: number): void;
  get_context(): StCairoContext;
  get_surface_size(): readonly [number, number];
}

/** The accent blue of the charts of g-os. */
const CURVE_RED = 10 / 255;
const CURVE_GREEN = 132 / 255;
const CURVE_BLUE = 1;

/** A line chart of the last values (0 to 100), drawn on a St drawing area. */
@Component({selector: 'g-os-sparkline', templateUrl: './sparkline.component.gtpl'})
export class SparklineComponent {
  readonly width = input(192);
  readonly height = input(48);
  readonly values = input<readonly number[]>([]);
  private drawing: CairoDrawHandle | null = null;

  readonly refs = {
    area: (area: DrawingAreaLike) => {
      this.drawing = connectStCairoDraw(area as never, (context, width, height) => this.draw(context, width, height));
    },
  };

  constructor() {
    // Redraw when the values change.
    effect(() => {
      this.values();
      this.drawing?.queueDraw();
    });
  }

  private draw(context: StCairoContext, width: number, height: number): void {
    const values = this.values().slice(-32);
    if (values.length === 0 || width <= 0 || height <= 0) return;
    const points = values.map((value, index) => [
      values.length === 1 ? 0 : index * width / (values.length - 1),
      height - Math.max(0, Math.min(100, value)) / 100 * (height - 4) - 2,
    ] as const);
    const first = points[0]!;
    const last = points.at(-1)!;
    const right = values.length === 1 ? width : last[0];

    // The filled area under the curve.
    context.save();
    context.moveTo(first[0], height);
    for (const [x, y] of points) context.lineTo(x, y);
    if (values.length === 1) context.lineTo(width, first[1]);
    context.lineTo(right, height);
    context.setSourceRGBA(CURVE_RED, CURVE_GREEN, CURVE_BLUE, 0.14);
    context.fill();

    // The curve itself.
    context.moveTo(first[0], first[1]);
    for (const [x, y] of points.slice(1)) context.lineTo(x, y);
    if (values.length === 1) context.lineTo(width, first[1]);
    context.setSourceRGBA(CURVE_RED, CURVE_GREEN, CURVE_BLUE, 0.95);
    context.setLineWidth(2.5);
    context.stroke();
    context.restore();
  }
}
