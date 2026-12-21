import Clutter from 'gi://Clutter';
import {
  Component, connectStCairoDraw, effect, input, type CairoDrawHandle, type StCairoContext,
} from 'gnome-extension-framework/runtime';

/** The St widget that stacks the drawing and the label. */
interface StackLike {
  set_layout_manager(manager: unknown): void;
}

/** The St drawing area of the ring. */
interface DrawingAreaLike {
  queue_repaint(): void;
  connect(signal: 'repaint', callback: (...args: unknown[]) => unknown): number;
  disconnect(handlerId: number): void;
  get_context(): StCairoContext;
  get_surface_size(): readonly [number, number];
}

/** The accent blue of the charts of g-os (rings and curves). */
const RING_RED = 10 / 255;
const RING_GREEN = 132 / 255;
const RING_BLUE = 1;

/** A circle of progress from 0 to 100 %, with a label in its centre. */
@Component({selector: 'g-os-progress-ring', templateUrl: './progress-ring.component.gtpl'})
export class ProgressRingComponent {
  readonly size = input(96);
  /** From 0 to 100. */
  readonly value = input(0);
  readonly label = input('');
  private drawing: CairoDrawHandle | null = null;

  readonly refs = {
    // The label is stacked over the drawing: a binary layout places every child at the same spot.
    stack: (stack: StackLike) => stack.set_layout_manager(new Clutter.BinLayout()),
    area: (area: DrawingAreaLike) => {
      this.drawing = connectStCairoDraw(area as never, (context, width, height) => this.draw(context, width, height));
    },
  };

  constructor() {
    // Redraw when the value changes.
    effect(() => {
      this.value();
      this.drawing?.queueDraw();
    });
  }

  private draw(context: StCairoContext, width: number, height: number): void {
    const centreX = width / 2;
    const centreY = height / 2;
    const radius = Math.max(1, Math.min(width, height) * 0.38);
    const start = -Math.PI / 2;
    const fraction = Math.max(0, Math.min(100, Number(this.value()) || 0)) / 100;

    context.save();
    context.setLineWidth(Math.max(5, Math.min(width, height) * 0.1));
    context.setSourceRGBA(RING_RED, RING_GREEN, RING_BLUE, 0.2);
    context.arc(centreX, centreY, radius, 0, Math.PI * 2);
    context.stroke();
    if (fraction > 0) {
      context.setSourceRGBA(RING_RED, RING_GREEN, RING_BLUE, 0.95);
      context.arc(centreX, centreY, radius, start, start + Math.PI * 2 * fraction);
      context.stroke();
    }
    context.restore();
  }
}
