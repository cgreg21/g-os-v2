/** The kinds of properties a layer can have: each one checks what is written in `face.json`, then reads it on a dial. */
import type { Rgba } from 'gnome-extension-framework/runtime';
import { pointAt, type Point } from '../../app/dial-geometry.ts';
import { kindName, parseExpression, parseText, type Kind, type Names, type Values } from './expression.ts';
import { dialOf, FUNCTIONS, radians } from './vocabulary.ts';

/** What is learnt about a face while it is read. */
export interface Findings {
  readonly problems: string[];
  /** The pictures it draws, beside `face.json`. */
  readonly files: Set<string>;
  /** How many shapes are drawn, at most. */
  shapes: number;
  /** Whether it says when the small dials are drawn. */
  infos: boolean;
}

/** Where something is written in the file, and the names it can use. */
export interface Place {
  readonly path: string;
  readonly names: Names;
  readonly findings: Findings;
}

export const inside = (place: Place, part: string | number): Place => ({ ...place, path: typeof part === 'number' ? `${place.path}[${part}]` : place.path ? `${place.path}.${part}` : part });
export function problem({ path, findings }: Place, message: string): void {
  findings.problems.push(`${path || 'face.json'} : ${message}`);
}
export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export type Read<T> = (values: Values) => T;
/** Gives what reads the property, or tells a problem and gives something harmless. */
export type Property<T> = (value: unknown, place: Place) => Read<T>;

/** Reads something that can throw. */
function attempt<T>(place: Place, read: () => T, otherwise: T): T {
  try {
    return read();
  } catch (error) {
    problem(place, error instanceof Error ? error.message : String(error));
    return otherwise;
  }
}

function expression<T>(source: string, kind: Kind, place: Place, otherwise: T): Read<T> {
  return attempt(place, () => {
    const parsed = parseExpression(source, place.names, FUNCTIONS);
    if (parsed.kind !== kind) throw new Error(`il faut ${kindName(kind)}, pas ${kindName(parsed.kind)}`);
    return parsed.read as unknown as Read<T>;
  }, () => otherwise);
}

/** Cairo stops drawing for good after a number that is not one. */
const finite = (read: Read<number>): Read<number> => (values) => {
  const value = read(values);
  return Number.isFinite(value) ? value : 0;
};

/** What a property is worth when the face does not give it; without it, the face has to. */
const optional = <T>(property: Property<T>, fallback: unknown): Property<T> => (value, place) => {
  if (value === undefined && fallback === undefined) problem(place, 'est obligatoire');
  return value === undefined && fallback === undefined ? () => undefined as T : property(value ?? fallback, place);
};

const aNumber: Property<number> = (value, place) => {
  if (typeof value === 'number' && Number.isFinite(value)) return () => value;
  if (typeof value === 'string') return finite(expression(value, 'number', place, 0));
  problem(place, 'il faut un nombre ou une expression');
  return () => 0;
};
export const number = (fallback?: number | string): Property<number> => optional(aNumber, fallback);

/** A length: under zero, Cairo refuses to draw it. */
export const length = (fallback?: number | string): Property<number> => {
  const property = number(fallback);
  return (value, place) => {
    const read = property(value, place);
    return (values) => Math.max(0, read(values));
  };
};

/** Degrees in the file, radians for the pen. */
export const angle = (fallback?: number | string): Property<number> => {
  const property = number(fallback);
  return (value, place) => {
    const read = property(value, place);
    return (values) => radians(read(values));
  };
};

export const flag = (fallback: boolean): Property<boolean> => optional((value, place) => {
  if (typeof value === 'boolean') return () => value;
  const read = aNumber(value, place);
  return (values) => read(values) !== 0;
}, fallback);

export const color = (fallback?: string): Property<Rgba> => optional((value, place) => {
  const black = { red: 0, green: 0, blue: 0, alpha: 1 };
  if (typeof value === 'string') return expression(value, 'color', place, black);
  problem(place, 'il faut une couleur : "ink", "#rrggbb", "fade(accent, 0.5)"…');
  return () => black;
}, fallback);

export const text = (): Property<string> => optional((value, place) => {
  if (typeof value === 'string') return attempt(place, () => parseText(value, place.names, FUNCTIONS), () => '');
  problem(place, 'il faut un texte');
  return () => '';
}, undefined);

/** A plain word, that no expression changes. */
export const word = <T extends string>(choices: readonly T[] | null, fallback?: T): Property<T> => optional((value, place) => {
  if (typeof value !== 'string' || (choices && !choices.includes(value as T))) problem(place, choices ? `il faut ${choices.map((one) => `"${one}"`).join(' ou ')}` : 'il faut un texte');
  return () => value as T;
}, fallback);

const pair = (value: readonly unknown[], place: Place): Read<Point> => {
  if (value.length !== 2) problem(place, 'un point a deux nombres : [x, y]');
  const [x, y] = [aNumber(value[0], inside(place, 0)), aNumber(value[1], inside(place, 1))];
  return (values) => [x(values), y(values)];
};

/** `[x, y]` from the centre, or an angle with a `distance` from the centre or an `inset` from the edge. */
export const point = (fallback?: Point): Property<Point> => optional((value, place) => {
  if (Array.isArray(value)) return pair(value, place);
  if (!isRecord(value) || ('distance' in value) === ('inset' in value) || Object.keys(value).length !== 2) {
    problem(place, 'il faut [x, y], {"angle", "distance"} ou {"angle", "inset"}');
    return () => [0, 0];
  }
  const turned = angle()(value.angle, inside(place, 'angle'));
  if ('distance' in value) {
    const distance = aNumber(value.distance, inside(place, 'distance'));
    return (values) => pointAt(turned(values), distance(values));
  }
  const inset = aNumber(value.inset, inside(place, 'inset'));
  return (values) => {
    const towards = turned(values);
    return pointAt(towards, dialOf(values).pen.edge(towards, inset(values)));
  };
}, fallback);

const MOST_POINTS = 200;
export const points = (): Property<readonly Point[]> => optional((value, place) => {
  if (!Array.isArray(value) || value.length < 3 || value.length > MOST_POINTS) {
    problem(place, `il faut une liste de 3 à ${MOST_POINTS} points [x, y]`);
    return () => [];
  }
  const all = value.map((one, index) => {
    if (Array.isArray(one)) return pair(one, inside(place, index));
    problem(inside(place, index), 'il faut [x, y]');
    return (): Point => [0, 0];
  });
  return (values) => all.map((read) => read(values));
}, undefined);

export const PICTURE = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}\.png$/;
export const picture = (): Property<string> => optional((value, place) => {
  if (typeof value !== 'string' || !PICTURE.test(value)) problem(place, 'il faut le nom d’une image PNG, placée à côté de face.json');
  else place.findings.files.add(value);
  return () => value as string;
}, undefined);

/** Tells the properties that do not exist: they are mostly misspelt. */
export function onlyKnown(value: Readonly<Record<string, unknown>>, known: readonly string[], place: Place): void {
  for (const key of Object.keys(value)) if (!known.includes(key)) problem(inside(place, key), `cette propriété n’existe pas ici (${known.join(', ')})`);
}
