import type { CairoContext } from 'gnome-extension-framework/runtime';
import type { Rgba } from './analog-format.ts';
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
}

const [BUTT, ROUND] = [0, 1];

/** Draws a dial whose centre is (0, 0) and whose edge is at 1. Angles are in radians, clockwise from 12 o'clock. */
export class Pen {
  private readonly context: DialContext;

  constructor(context: CairoContext, readonly square: boolean, x: number, y: number, private readonly radius: number) {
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
  text(value: string, [x, y]: Point, size: number, colour: Rgba, bold = true): void {
    this.context.selectFontFace('sans-serif', 0, bold ? 1 : 0);
    this.context.setFontSize(size);
    const { xBearing, yBearing, width, height } = this.context.textExtents(value);
    this.context.moveTo(x - xBearing - width / 2, y - yBearing - height / 2);
    this.paint(colour).showText(value);
  }
}
