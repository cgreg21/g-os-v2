/** The GNOME accent colours (`org.gnome.desktop.interface accent-color`), as libadwaita draws them. */
export const ACCENT_COLORS: Readonly<Record<string, string>> = {
  blue: '#3584e4', teal: '#2190a4', green: '#3a944a', yellow: '#c88800', orange: '#ed5b00',
  red: '#e62d42', pink: '#d56199', purple: '#9141ac', slate: '#6f8396',
};
/** The accent of what has no colour. */
const GREY = 'slate';
/** The colourfulness under which a picture is grey, or almost: just above the one of the grey accent. */
const COLOURED = 0.04;

/** The hue, in radians, and the colourfulness of a colour, as the eye sees them (OKLab). */
export function hueOf(red: number, green: number, blue: number): { hue: number; chroma: number } {
  const [r, g, b] = [red, green, blue].map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const [x, y] = [1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  return { hue: Math.atan2(y, x), chroma: Math.hypot(x, y) };
}

/** Points read along each side of a picture, for its main colour. */
const POINTS = 64;

/**
 * The colour that is seen first in a picture: the average of the pixels whose hue is the one of its accent, the vivid
 * ones above all. A grey picture gives its average.
 */
export function mainColor(pixels: Pixels): readonly [red: number, green: number, blue: number] {
  const { bytes, width, height, channels, rowstride } = pixels;
  const small: number[] = [];
  const [columns, rows] = [Math.min(POINTS, width), Math.min(POINTS, height)];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const at = Math.floor((row + 0.5) * height / rows) * rowstride + Math.floor((column + 0.5) * width / columns) * channels;
      small.push(bytes[at]!, bytes[at + 1]!, bytes[at + 2]!);
    }
  }
  const accent = accentOf({ bytes: Uint8Array.from(small), width: columns, height: rows, channels: 3, rowstride: columns * 3 });
  const wanted = HUES.find(({ name }) => name === accent)?.hue;
  const total = [0, 0, 0];
  let weights = 0;
  for (let at = 0; at < small.length; at += 3) {
    const color = small.slice(at, at + 3) as [number, number, number];
    const { hue, chroma } = hueOf(...color);
    const weight = wanted === undefined ? 1 : apart(hue, wanted) < NEAR ? chroma ** 2 : 0;
    weights += weight;
    color.forEach((value, channel) => { total[channel]! += value * weight; });
  }
  return total.map((sum) => Math.round(sum / (weights || 1))) as unknown as readonly [number, number, number];
}

const HUES = Object.entries(ACCENT_COLORS).filter(([name]) => name !== GREY).map(([name, hex]) => ({
  name, hue: hueOf(...[1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as [number, number, number]).hue,
}));

/** Between two hues, by the shortest way around the circle. */
const apart = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** How far a hue still is the same colour, in radians. */
const NEAR = 0.5;

/** The pixels of a picture: `channels` bytes each, on lines of `rowstride` bytes. */
export interface Pixels {
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly rowstride: number;
}

/**
 * The accent closest to the main colour of a picture: each pixel counts for its hue, and a vivid one
 * for much more than a pale one, which is most often a background.
 */
export function accentOf({ bytes, width, height, channels, rowstride }: Pixels): string {
  const weights = HUES.map(() => 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * rowstride + x * channels;
      const { hue, chroma } = hueOf(bytes[at]!, bytes[at + 1]!, bytes[at + 2]!);
      const distances = HUES.map((accent) => apart(accent.hue, hue));
      weights[distances.indexOf(Math.min(...distances))]! += chroma ** 2;
    }
  }
  const mean = Math.sqrt(weights.reduce((total, weight) => total + weight, 0) / (width * height));
  return mean < COLOURED ? GREY : HUES[weights.indexOf(Math.max(...weights))]!.name;
}
