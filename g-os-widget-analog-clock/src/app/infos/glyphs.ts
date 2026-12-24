import type { Rgba } from 'gnome-extension-framework/runtime';
import { moonOutline, turn, type Point } from '../dial-geometry.ts';
import type { Pen } from '../pen.ts';
import type { GlyphName } from './readings.ts';

/** Draws in a box from -1 to 1. */
type Draw = (box: GlyphBox) => void;

/** The box of a glyph on the dial: the same shapes as the pen, in shares of the half size of the glyph. */
class GlyphBox {
  constructor(private readonly pen: Pen, private readonly middle: Point, private readonly half: number, private readonly colour: Rgba) {}

  private at([x, y]: Point): Point {
    return [this.middle[0] + x * this.half, this.middle[1] + y * this.half];
  }

  disc(middle: Point, radius: number): void {
    this.pen.disc(this.at(middle), radius * this.half, this.colour);
  }

  line([x, y]: Point, length: number, angle: number, width = 0.18): void {
    this.pen.ray(angle, 0, length * this.half, width * this.half, this.colour, true, this.at([x, y]));
  }

  fill(middle: Point, width: number, height: number, radius = 0.1): void {
    this.pen.pill(this.at(middle), width * this.half, height * this.half, radius * this.half, this.colour);
  }

  frame(middle: Point, width: number, height: number, radius = 0.2): void {
    this.pen.frame(this.at(middle), width * this.half, height * this.half, radius * this.half, 0.17 * this.half, this.colour);
  }

  shape(points: readonly Point[]): void {
    this.pen.polygon(points.map((point) => this.at(point)), this.colour);
  }
}

const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3].map((quarter) => turn(quarter, 4)) as [number, number, number, number];

const cloud = (box: GlyphBox, x: number, y: number, size: number): void => {
  box.disc([x - 0.46 * size, y + 0.12 * size], 0.36 * size);
  box.disc([x + 0.02 * size, y - 0.16 * size], 0.5 * size);
  box.disc([x + 0.52 * size, y + 0.14 * size], 0.34 * size);
  box.fill([x + 0.02 * size, y + 0.28 * size], 1.0 * size, 0.4 * size, 0.1 * size);
};

const sun = (box: GlyphBox, x: number, y: number, size: number): void => {
  box.disc([x, y], 0.42 * size);
  for (let ray = 0; ray < 8; ray++) {
    const angle = turn(ray, 8);
    box.line([x + Math.sin(angle) * 0.66 * size, y - Math.cos(angle) * 0.66 * size], 0.24 * size, angle, 0.16 * size);
  }
};

const GLYPHS: Readonly<Record<GlyphName, Draw>> = {
  calendar: (box) => {
    box.frame([0, 0.12], 1.5, 1.4);
    box.fill([0, -0.4], 1.5, 0.42);
    for (const x of [-0.4, 0.4]) box.line([x, -0.7], 0.2, UP);
  },
  battery: (box) => {
    box.frame([-0.1, 0], 1.6, 0.95);
    box.fill([-0.3, 0], 0.85, 0.5, 0.06);
    box.fill([0.88, 0], 0.18, 0.4, 0.06);
  },
  cpu: (box) => {
    box.frame([0, 0], 1.1, 1.1);
    box.fill([0, 0], 0.5, 0.5, 0.06);
    for (const side of [-0.3, 0.3]) {
      box.line([side, -0.62], 0.26, UP, 0.15);
      box.line([side, 0.62], 0.26, DOWN, 0.15);
      box.line([-0.62, side], 0.26, LEFT, 0.15);
      box.line([0.62, side], 0.26, RIGHT, 0.15);
    }
  },
  memory: (box) => {
    box.frame([0, -0.12], 1.8, 0.9);
    for (const x of [-0.45, 0, 0.45]) box.fill([x, -0.12], 0.24, 0.42, 0.04);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) box.line([x, 0.5], 0.16, DOWN, 0.16);
  },
  sun: (box) => sun(box, 0, 0, 1),
  moon: (box) => box.shape(moonOutline(0.17).map(([x, y]): Point => [x * 0.85 - 0.35, y * 0.85])),
  fair: (box) => {
    sun(box, -0.34, -0.36, 0.66);
    cloud(box, 0.14, 0.34, 0.9);
  },
  cloud: (box) => cloud(box, 0, 0, 1.1),
  rain: (box) => {
    cloud(box, 0, -0.3, 0.95);
    for (const x of [-0.4, 0.05, 0.5]) box.line([x, 0.36], 0.42, turn(6.6, 12), 0.16);
  },
  snow: (box) => {
    cloud(box, 0, -0.3, 0.95);
    for (const [x, y] of [[-0.45, 0.42], [0, 0.72], [0.45, 0.42]] as const) box.disc([x, y], 0.13);
  },
  storm: (box) => {
    cloud(box, 0, -0.3, 0.95);
    box.shape([[0.14, 0.2], [-0.3, 0.66], [0, 0.66], [-0.14, 1], [0.34, 0.5], [0.04, 0.5]]);
  },
  fog: (box) => {
    for (const [y, from, to] of [[-0.6, -0.5, 0.5], [-0.2, -0.8, 0.6], [0.2, -0.6, 0.8], [0.6, -0.4, 0.4]] as const) box.line([from, y], to - from, RIGHT);
  },
};

export function drawGlyph(pen: Pen, name: GlyphName, middle: Point, size: number, colour: Rgba): void {
  GLYPHS[name](new GlyphBox(pen, middle, size / 2, colour));
}
