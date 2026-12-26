import type { CairoContext, Rgba } from 'gnome-extension-framework/runtime';
import { cornerRadius, edgeDistance, pointAt, type Point } from './dial-geometry.ts';

/** What the dials use of Cairo, beyond what the framework declares. */
interface DialContext extends CairoContext {
  arcNegative(x: number, y: number, radius: number, angle1: number, angle2: number): void;
  newSubPath(): void;
  scale(x: number, y: number): void;
  rotate(angle: number): void;
  setLineCap(cap: number): void;
  setLineJoin(join: number): void;
  selectFontFace(family: string, slant: number, weight: number): void;
  setFontSize(size: number): void;
  textExtents(text: string): { xBearing: number; yBearing: number; width: number; height: number };
  showText(text: string): void;
  clip(): void;
  setSourceSurface(surface: unknown, x: number, y: number): void;
  paintWithAlpha(alpha: number): void;
}

/** A picture of a face: a Cairo surface. */
export interface Picture {
  getWidth(): number;
  getHeight(): number;
}
export type Pictures = ReadonlyMap<string, Picture>;

const [BUTT, ROUND] = [0, 1];

/** Draws a dial whose centre is (0, 0) and whose edge is at 1. Angles are in radians, clockwise from 12 o'clock. */
export class Pen {
  private readonly context: DialContext;

  constructor(context: CairoContext, readonly square: boolean, x: number, y: number, private readonly radius: number, private readonly pictures: Pictures = new Map()) {
    this.context = context as DialContext;
    context.save();
    context.translate(x, y);
    this.context.scale(radius, radius);
    this.context.setLineJoin(ROUND);
  }

  end(): void {
    this.context.restore();
  }

  /** A length in pixels, for what has to stay visible on a small dial. */
  pixels(count: number): number {
    return count / this.radius;
  }

  /** The distance of the edge at an angle, `inset` inside it. */
  edge(angle: number, inset = 0): number {
    return edgeDistance(this.square, angle, inset);
  }

  private paint({ red, green, blue, alpha }: Rgba): DialContext {
    this.context.setSourceRGBA(red, green, blue, alpha);
    return this.context;
  }

  /** The shape of the dial, filled. */
  plate(inset: number, colour: Rgba): void {
    this.shape(inset);
    this.paint(colour).fill();
  }

  /** The shape of the dial, as a line inside its edge. */
  outline(inset: number, width: number, colour: Rgba): void {
    this.shape(inset + width / 2);
    this.paint(colour).setLineWidth(width);
    this.context.stroke();
  }

  private shape(inset: number): void {
    const half = 1 - inset;
    if (this.square) this.box(-half, -half, half * 2, half * 2, cornerRadius(inset));
    else this.circle(0, 0, half);
  }

  private circle(x: number, y: number, radius: number): void {
    this.context.newSubPath();
    this.context.arc(x, y, radius, 0, Math.PI * 2);
  }

  private box(x: number, y: number, width: number, height: number, radius: number): void {
    const [right, bottom, quarter] = [x + width, y + height, Math.PI / 2];
    this.context.newSubPath();
    this.context.arc(right - radius, y + radius, radius, -quarter, 0);
    this.context.arc(right - radius, bottom - radius, radius, 0, quarter);
    this.context.arc(x + radius, bottom - radius, radius, quarter, quarter * 2);
    this.context.arc(x + radius, y + radius, radius, quarter * 2, quarter * 3);
    this.context.closePath();
  }

  /** A part of the edge of the dial, with round ends: an arc on a round one. */
  band(inset: number, width: number, colour: Rgba, from: number, to: number): void {
    if (to <= from) return;
    const steps = Math.max(2, Math.ceil((to - from) * 24));
    for (let step = 0; step <= steps; step++) {
      const angle = from + ((to - from) * step) / steps;
      const [x, y] = pointAt(angle, this.edge(angle, inset));
      if (step === 0) this.context.moveTo(x, y);
      else this.context.lineTo(x, y);
    }
    this.line(width, colour, true);
  }

  private line(width: number, colour: Rgba, round: boolean): void {
    this.context.setLineCap(round ? ROUND : BUTT);
    this.paint(colour).setLineWidth(width);
    this.context.stroke();
  }

  disc([x, y]: Point, radius: number, colour: Rgba): void {
    this.circle(x, y, radius);
    this.paint(colour).fill();
  }

  ring([x, y]: Point, radius: number, width: number, colour: Rgba): void {
    this.circle(x, y, radius);
    this.line(width, colour, false);
  }

  /** A part of a circle around a point, with round ends; angles from 12 o'clock. */
  arc([x, y]: Point, radius: number, width: number, colour: Rgba, from: number, to: number): void {
    this.context.newSubPath();
    this.context.arc(x, y, radius, from - Math.PI / 2, to - Math.PI / 2);
    this.line(width, colour, true);
  }

  /** The line of a rounded box around its middle. */
  frame([x, y]: Point, width: number, height: number, radius: number, line: number, colour: Rgba): void {
    this.box(x - width / 2, y - height / 2, width, height, radius);
    this.line(line, colour, false);
  }

  /** A rounded box around its middle. */
  pill([x, y]: Point, width: number, height: number, radius: number, colour: Rgba): void {
    this.box(x - width / 2, y - height / 2, width, height, radius);
    this.paint(colour).fill();
  }

  /** A line along a ray, between two distances from the centre. */
  ray(angle: number, from: number, to: number, width: number, colour: Rgba, round = true, [x, y]: Point = [0, 0]): void {
    const [start, end] = [pointAt(angle, from), pointAt(angle, to)];
    this.context.moveTo(x + start[0], y + start[1]);
    this.context.lineTo(x + end[0], y + end[1]);
    this.line(width, colour, round);
  }

  /** A mark that starts `inset` inside the edge and goes towards the centre. */
  mark(angle: number, inset: number, length: number, width: number, colour: Rgba, round = false): void {
    const outer = this.edge(angle, inset);
    this.ray(angle, outer - length, outer, width, colour, round);
  }

  /** A closed shape, given as if the angle pointed up. */
  polygon(points: readonly Point[], colour: Rgba, angle = 0, middle: Point = [0, 0]): void {
    this.context.save();
    this.context.translate(middle[0], middle[1]);
    this.context.rotate(angle);
    points.forEach(([x, y], index) => (index === 0 ? this.context.moveTo(x, y) : this.context.lineTo(x, y)));
    this.context.closePath();
    this.context.restore();
    this.paint(colour).fill();
  }

  /** A text around its middle. */
  text(value: string, [x, y]: Point, size: number, colour: Rgba, bold = true, font = 'sans-serif'): void {
    this.context.selectFontFace(font, 0, bold ? 1 : 0);
    this.context.setFontSize(size);
    const { xBearing, yBearing, width, height } = this.context.textExtents(value);
    this.context.moveTo(x - xBearing - width / 2, y - yBearing - height / 2);
    this.paint(colour).showText(value);
  }

  /** Draws around another centre, turned. */
  group([x, y]: Point, angle: number, draw: () => void): void {
    this.context.save();
    this.context.translate(x, y);
    this.context.rotate(angle);
    draw();
    this.context.restore();
  }

  /** A picture whose `pivot`, in shares of its size, is at a point; it turns around it. */
  image(name: string, [x, y]: Point, width: number, [pivotX, pivotY]: Point, angle: number, opacity: number): void {
    const picture = this.pictures.get(name);
    if (!picture || width <= 0) return;
    const scale = width / picture.getWidth();
    this.context.save();
    this.context.translate(x, y);
    this.context.rotate(angle);
    this.context.scale(scale, scale);
    this.context.setSourceSurface(picture, -pivotX * picture.getWidth(), -pivotY * picture.getHeight());
    this.context.paintWithAlpha(Math.min(1, Math.max(0, opacity)));
    this.context.restore();
  }

  /** A picture that covers the whole dial, and takes its shape. */
  background(name: string): void {
    const picture = this.pictures.get(name);
    if (!picture) return;
    this.context.save();
    this.shape(0);
    this.context.clip();
    this.image(name, [0, 0], 2 * Math.max(1, picture.getWidth() / picture.getHeight()), [0.5, 0.5], 0, 1);
    this.context.restore();
  }
}
