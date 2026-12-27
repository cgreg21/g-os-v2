/** What moves in a living wallpaper: worked out once for each picture, apart from GJS so that it can be tested with Node. */
import { hueOf, type Pixels } from '../../common/models/accents.ts';
import type { Rect, Rgb } from './backdrop.ts';

/** The columns of the map. */
const COLUMNS = 192;
/** The picture is cut in tiles, of which only those that move are drawn again. */
const TILES = { columns: 32, rows: 20 } as const;
/** Each part to redraw has a cost of its own. */
const MOST_ZONES = 20;
/** The largest part of a picture that moves: the rest gives it its stillness, and costs nothing. */
const MOST_MOVING = 0.25;
/** The colourfulness under which a point is grey. */
const COLOURED = 0.04;
/** The part of a picture that has to be vivid for it to have a colour: a few leaves are enough. Without one, its lights move. */
const FEW = 0.004;
const HUES = 24;
/** How far a hue is still the main one, in radians. */
const NEAR = 0.6;
/** Under this part of its movement, a point is still. */
export const STILL = 0.08;

export interface LivingMap {
  readonly width: number;
  readonly height: number;
  /** For each point: the way it flows (red across, green down, 128 for none), how much it moves (blue), and 255. */
  readonly bytes: Uint8Array;
  /** Where it moves, as parts of the picture from 0 to 1. They do not overlap. */
  readonly zones: readonly Rect[];
  /** The colour of what moves. */
  readonly color: Rgb;
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const smooth = (low: number, high: number, value: number): number => {
  const part = clamp((value - low) / Math.max(high - low, 1e-6), 0, 1);
  return part * part * (3 - 2 * part);
};

/** The average of each value with its neighbours, along the lines then along the columns. */
function blurred(values: Float32Array, width: number, height: number, radius: number): Float32Array {
  const along = (from: Float32Array, count: number, length: number, step: number, next: number): Float32Array => {
    const to = new Float32Array(from.length);
    for (let line = 0; line < count; line++) {
      const start = line * next;
      const at = (index: number) => from[start + clamp(index, 0, length - 1) * step]!;
      let sum = 0;
      for (let index = -radius; index <= radius; index++) sum += at(index);
      for (let index = 0; index < length; index++) {
        to[start + index * step] = sum / (2 * radius + 1);
        sum += at(index + radius + 1) - at(index - radius);
      }
    }
    return to;
  };
  return along(along(values, height, width, 1, width), width, height, width, 1);
}

const apart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * The points of a picture on a smaller grid: how light each one is, and how much it has of the liveliest colour. This one is not
 * the main colour of the picture: red leaves on a grey ink are what moves.
 */
function read(pixels: Pixels, width: number, height: number): { light: Float32Array; vivid: Float32Array; color: Rgb } {
  const size = width * height;
  const [light, vivid, hues, chromas] = [new Float32Array(size), new Float32Array(size), new Float32Array(size), new Float32Array(size)];
  const colors = new Uint8Array(size * 3);
  const weights = new Float32Array(HUES);
  let coloured = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = Math.floor((y + 0.5) * pixels.height / height) * pixels.rowstride + Math.floor((x + 0.5) * pixels.width / width) * pixels.channels;
      const [red, green, blue] = [pixels.bytes[at]!, pixels.bytes[at + 1]!, pixels.bytes[at + 2]!];
      const point = y * width + x;
      light[point] = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      const { hue, chroma } = hueOf(red, green, blue);
      [hues[point], chromas[point]] = [hue, chroma];
      colors.set([red, green, blue], point * 3);
      if (chroma > COLOURED * 2) coloured++;
      weights[Math.floor((hue / (2 * Math.PI) + 1) * HUES) % HUES]! += chroma ** 3;
    }
  }
  const grey = coloured < FEW * size;
  const main = (weights.indexOf(Math.max(...weights)) + 0.5) * 2 * Math.PI / HUES;
  const total = [0, 0, 0];
  let sum = 0;
  for (let point = 0; point < size; point++) {
    vivid[point] = grey ? light[point]! * 0.3 : chromas[point]! * (1 - smooth(NEAR, NEAR * 2, apart(hues[point]!, main)));
    const weight = vivid[point]! ** 3;
    sum += weight;
    for (let channel = 0; channel < 3; channel++) total[channel]! += colors[point * 3 + channel]! * weight;
  }
  return { light, vivid, color: total.map((value) => Math.round(value / (sum || 1))) as unknown as Rgb };
}

/** How much each point moves: the vivid ones, but never more than a part of the picture. */
function movement(vivid: Float32Array, width: number, height: number): Float32Array {
  const soft = blurred(vivid, width, height, 1);
  const sorted = Float32Array.from(soft).sort();
  const low = Math.max(COLOURED, sorted[Math.floor(sorted.length * (1 - MOST_MOVING))]!);
  const high = Math.max(low * 1.6, sorted[Math.floor(sorted.length * 0.97)]! * 0.7);
  return blurred(soft.map((value) => smooth(low, high, value)), width, height, 1);
}

/** The way each point flows: along the strokes of the picture, and rather upwards, as a smoke. */
function currents(light: Float32Array, width: number, height: number): { across: Float32Array; down: Float32Array } {
  const size = width * height;
  const [xx, yy, xy] = [new Float32Array(size), new Float32Array(size), new Float32Array(size)];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (column: number, row: number) => light[clamp(row, 0, height - 1) * width + clamp(column, 0, width - 1)]!;
      const [dx, dy] = [at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)];
      const point = y * width + x;
      xx[point] = dx * dx;
      yy[point] = dy * dy;
      xy[point] = dx * dy;
    }
  }
  const [sumX, sumY, sumXY] = [xx, yy, xy].map((values) => blurred(values, width, height, 3)) as [Float32Array, Float32Array, Float32Array];
  const [across, down] = [new Float32Array(size), new Float32Array(size)];
  for (let point = 0; point < size; point++) {
    const [a, b, c] = [sumX[point]!, sumY[point]!, sumXY[point]!];
    // The strokes go across the slope of the light. `sure` tells how much they all go the same way there.
    const angle = 0.5 * Math.atan2(2 * c, a - b) + Math.PI / 2;
    const sure = Math.hypot(a - b, 2 * c) / Math.max(a + b, 1e-6);
    const way = Math.sin(angle) > 0 ? -1 : 1;
    across[point] = way * Math.cos(angle) * sure;
    down[point] = way * Math.sin(angle) * sure - 0.6 * (1 - sure);
  }
  return { across: blurred(across, width, height, 3), down: blurred(down, width, height, 3) };
}

/** The tiles that move, joined in a few rectangles. */
function zonesOf(moves: Float32Array, width: number, height: number): Rect[] {
  const { columns, rows } = TILES;
  const moving = (column: number, row: number): boolean => {
    // One point more on each side: the picture is drawn smooth between the points of the map.
    const [left, right] = [Math.floor(column * width / columns) - 1, Math.ceil((column + 1) * width / columns) + 1];
    const [top, bottom] = [Math.floor(row * height / rows) - 1, Math.ceil((row + 1) * height / rows) + 1];
    for (let y = Math.max(0, top); y < Math.min(height, bottom); y++) {
      for (let x = Math.max(0, left); x < Math.min(width, right); x++) if (moves[y * width + x]! > STILL) return true;
    }
    return false;
  };
  const zones: { x: number; y: number; width: number; height: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (!moving(column, row)) continue;
      const start = column;
      while (column + 1 < columns && moving(column + 1, row)) column++;
      zones.push({ x: start, y: row, width: column + 1 - start, height: 1 });
    }
  }
  return joined(zones).map((zone) => ({ x: zone.x / columns, y: zone.y / rows, width: zone.width / columns, height: zone.height / rows }));
}

const area = (zone: Rect): number => zone.width * zone.height;
const around = (a: Rect, b: Rect): Rect => {
  const [x, y] = [Math.min(a.x, b.x), Math.min(a.y, b.y)];
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Joins the two rectangles that waste the least, until few are left and joining more would add still tiles. */
function joined(rects: readonly Rect[]): Rect[] {
  let zones = [...rects];
  for (;;) {
    let best: { waste: number; zone: Rect } | null = null;
    for (const [index, a] of zones.entries()) {
      for (const b of zones.slice(index + 1)) {
        const zone = around(a, b);
        const waste = area(zone) - area(a) - area(b);
        if (!best || waste < best.waste) best = { waste, zone };
      }
    }
    if (!best || best.waste > 0 && zones.length <= MOST_ZONES) return zones;
    // What the new one covers goes with it, and what it only touches grows it: two zones never draw the same point.
    let { zone } = best;
    for (let grown = true; grown;) {
      grown = false;
      for (const other of zones) {
        const wider = around(zone, other);
        if (overlap(zone, other) && area(wider) > area(zone)) [zone, grown] = [wider, true];
      }
    }
    const whole = zone;
    zones = [...zones.filter((other) => !overlap(whole, other)), whole];
  }
}

/** What moves in a picture, from a small copy of it. */
export function livingMap(pixels: Pixels): LivingMap {
  const width = Math.min(COLUMNS, pixels.width);
  const height = Math.max(1, Math.round(width * pixels.height / pixels.width));
  const { light, vivid, color } = read(pixels, width, height);
  const moves = movement(vivid, width, height);
  const { across, down } = currents(light, width, height);
  const bytes = new Uint8Array(width * height * 4);
  for (let point = 0; point < moves.length; point++) {
    bytes[point * 4] = Math.round(127.5 + 127.5 * clamp(across[point]!, -1, 1));
    bytes[point * 4 + 1] = Math.round(127.5 + 127.5 * clamp(down[point]!, -1, 1));
    bytes[point * 4 + 2] = Math.round(255 * clamp(moves[point]!, 0, 1));
    bytes[point * 4 + 3] = 255;
  }
  return { width, height, bytes, zones: zonesOf(moves, width, height), color };
}

/** A zone of a picture on its monitor: its place, and the part of the picture that it shows. */
export interface ShownZone {
  readonly place: Rect;
  readonly part: Rect;
}

/** The zones that a monitor shows, in its own coordinates and on whole units, for a picture drawn at `picture` in them. */
export function shownZones(zones: readonly Rect[], picture: Rect, monitor: { readonly width: number; readonly height: number }): ShownZone[] {
  return zones.flatMap((zone) => {
    const left = Math.max(0, Math.floor(picture.x + zone.x * picture.width));
    const top = Math.max(0, Math.floor(picture.y + zone.y * picture.height));
    const right = Math.min(monitor.width, Math.floor(picture.x + (zone.x + zone.width) * picture.width));
    const bottom = Math.min(monitor.height, Math.floor(picture.y + (zone.y + zone.height) * picture.height));
    if (right <= left || bottom <= top) return [];
    const place = { x: left, y: top, width: right - left, height: bottom - top };
    return [{ place, part: {
      x: (left - picture.x) / picture.width, y: (top - picture.y) / picture.height, width: place.width / picture.width, height: place.height / picture.height,
    } }];
  });
}

/** Whether a window leaves nearly nothing of a monitor to see. */
export function hides(window: Rect, workArea: Rect): boolean {
  const width = Math.min(window.x + window.width, workArea.x + workArea.width) - Math.max(window.x, workArea.x);
  const height = Math.min(window.y + window.height, workArea.y + workArea.height) - Math.max(window.y, workArea.y);
  return width > 0 && height > 0 && width * height >= 0.95 * area(workArea);
}
