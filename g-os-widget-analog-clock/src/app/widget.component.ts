import {
  Component, connectStCairoDraw, input, type CairoDrawHandle, type GosWidgetContext, type StCairoContext,
} from 'gnome-extension-framework/runtime';
import { canvasAngle, faceRadius, handAngles, parseColor, type AnalogConfig, type Rgba } from './analog-format.ts';

/** The St drawing area used for the face. */
interface DrawingAreaLike {
  get_surface_size(): readonly [number, number];
  queue_repaint(): void;
  set_size(width: number, height: number): void;
  connect(signal: 'repaint', callback: (...args: unknown[]) => unknown): number;
  disconnect(handlerId: number): void;
  get_context(): StCairoContext;
}

/** The parts of the root St actor used to size the face. */
interface SizedActor {
  get_width(): number;
  get_height(): number;
  connect(signal: string, callback: () => void): number;
}

@Component({ selector: 'g-os-analog-clock-widget', templateUrl: './widget.component.gtpl' })
export default class AnalogClockWidgetComponent {
  readonly context = input.required<GosWidgetContext<AnalogConfig>>();
  private area: DrawingAreaLike | null = null;
  private drawing: CairoDrawHandle | null = null;
  private root: SizedActor | null = null;

  readonly refs = {
    area: (area: DrawingAreaLike) => {
      this.area = area;
      this.drawing = connectStCairoDraw(area as never, (context, width, height) => this.draw(context, width, height));
      this.resize();
    },
  };

  onInit(): void {
    const { api, config } = this.context();
    // Seconds need a redraw every second; otherwise the minute change is enough. g-os disconnects both.
    const redraw = () => this.drawing?.queueDraw();
    if (config['show-seconds']) api.every(1000, redraw);
    else api.watchClock(redraw);
    api.onCleanup(() => {
      this.drawing?.dispose();
      this.drawing = null;
    });
  }

  /**
   * Called by widget.ts with the root actor: the face always fills the widget, so it is resized with it.
   * The signal connections are disconnected by g-os when the widget is destroyed.
   */
  bindSize(root: object): void {
    this.root = root as SizedActor;
    const { api } = this.context();
    api.connect(this.root, 'notify::width', () => this.resize());
    api.connect(this.root, 'notify::height', () => this.resize());
    this.resize();
  }

  private resize(): void {
    if (!this.area || !this.root) return;
    const width = this.root.get_width();
    const height = this.root.get_height();
    if (width <= 0 || height <= 0) return;
    this.area.set_size(width, height);
    this.area.queue_repaint();
  }

  private draw(context: StCairoContext, width: number, height: number): void {
    const { config } = this.context();
    const centreX = width / 2;
    const centreY = height / 2;
    const radius = faceRadius(width, height);
    const ink = parseColor(config.color);
    const accent = parseColor(config['accent-color']);
    const now = new Date();
    const angles = handAngles({ hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds() });

    context.save();
    if (config['show-face']) this.drawFace(context, centreX, centreY, radius, ink);
    this.drawTicks(context, centreX, centreY, radius, ink);
    this.drawHand(context, centreX, centreY, angles.hour, radius * 0.5, radius * 0.07, ink);
    this.drawHand(context, centreX, centreY, angles.minute, radius * 0.8, radius * 0.045, ink);
    if (config['show-seconds'])
      this.drawHand(context, centreX, centreY, angles.second, radius * 0.9, radius * 0.02, accent);
    context.setSourceRGBA(ink.red, ink.green, ink.blue, ink.alpha);
    context.arc(centreX, centreY, radius * 0.05, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** The face: a faint disc with a hairline rim, as on the macOS clock. */
  private drawFace(context: StCairoContext, x: number, y: number, radius: number, ink: Rgba): void {
    context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.1 * ink.alpha);
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.16 * ink.alpha);
    context.setLineWidth(1);
    context.arc(x, y, Math.max(0.5, radius - 0.5), 0, Math.PI * 2);
    context.stroke();
  }

  /** Hour marks are short bars, minute marks small dots, as on the macOS clock. */
  private drawTicks(context: StCairoContext, x: number, y: number, radius: number, ink: Rgba): void {
    for (let index = 0; index < 60; index++) {
      const angle = canvasAngle((index / 60) * Math.PI * 2);
      if (index % 5 === 0) {
        const outer = radius * 0.96;
        const inner = radius * 0.8;
        context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.95 * ink.alpha);
        context.setLineWidth(Math.max(1, radius * 0.05));
        context.moveTo(x + inner * Math.cos(angle), y + inner * Math.sin(angle));
        context.lineTo(x + outer * Math.cos(angle), y + outer * Math.sin(angle));
        context.stroke();
      } else {
        context.setSourceRGBA(ink.red, ink.green, ink.blue, 0.55 * ink.alpha);
        context.arc(x + radius * 0.9 * Math.cos(angle), y + radius * 0.9 * Math.sin(angle), Math.max(0.8, radius * 0.018), 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  /** A hand is a line with a round end: the tip is a disc of the hand's width. */
  private drawHand(context: StCairoContext, x: number, y: number, clockwise: number, length: number,
    width: number, colour: Rgba): void {
    const angle = canvasAngle(clockwise);
    const tipX = x + length * Math.cos(angle);
    const tipY = y + length * Math.sin(angle);
    const thickness = Math.max(1, width);
    context.setSourceRGBA(colour.red, colour.green, colour.blue, colour.alpha);
    context.setLineWidth(thickness);
    context.moveTo(x, y);
    context.lineTo(tipX, tipY);
    context.stroke();
    context.arc(tipX, tipY, thickness / 2, 0, Math.PI * 2);
    context.fill();
  }
}
