/** The names and the functions that the expressions of a face can use, with what they are worth on a dial. */
import { moonPhase, pointAt } from '../../app/dial-geometry.ts';
import { fade, over, SLOTS, two, type Dial, type Slots } from '../../app/dial.ts';
import { isCovered } from '../../app/infos/small-dial.ts';
import type { Functions, Kind, Names, Value, Values } from './expression.ts';

/** A face counts its angles in degrees, clockwise from 12 o'clock. */
export const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const degrees = (angle: number): number => (angle * 180) / Math.PI;

const inFrench = (now: Date, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat('fr-FR', options).format(now);
const truth = (value: unknown): number => (value ? 1 : 0);

const NUMBERS: Readonly<Record<string, (dial: Dial) => number>> = {
  hour: ({ now }) => now.getHours(),
  hour12: ({ now }) => now.getHours() % 12 || 12,
  minute: ({ now }) => now.getMinutes(),
  second: ({ now }) => now.getSeconds(),
  day: ({ now }) => now.getDate(),
  month: ({ now }) => now.getMonth() + 1,
  year: ({ now }) => now.getFullYear(),
  weekday: ({ now }) => now.getDay(),
  hourAngle: ({ angles }) => degrees(angles.hour),
  minuteAngle: ({ angles }) => degrees(angles.minute),
  secondAngle: ({ angles }) => degrees(angles.second),
  dayAngle: ({ now }) => (now.getHours() * 60 + now.getMinutes()) / 4,
  moon: ({ now }) => moonPhase(now),
  px: ({ pen }) => pen.pixels(1),
  seconds: ({ seconds }) => truth(seconds),
  plate: ({ plate }) => truth(plate),
  square: ({ pen }) => truth(pen.square),
  detailed: ({ detailed }) => truth(detailed),
  tiny: ({ tiny }) => truth(tiny),
  ...Object.fromEntries(SLOTS.map((name) => [`info.${name}`, ({ infos }: Dial) => truth(infos[name])])),
};

const TEXTS: Readonly<Record<string, (dial: Dial) => string>> = {
  'weekday.short': ({ now }) => inFrench(now, { weekday: 'short' }),
  'weekday.long': ({ now }) => inFrench(now, { weekday: 'long' }),
  'month.short': ({ now }) => inFrench(now, { month: 'short' }),
  'month.long': ({ now }) => inFrench(now, { month: 'long' }),
};

const COLORS: Readonly<Record<string, (dial: Dial) => Value>> = {
  ink: ({ ink }) => ink,
  soft: ({ soft }) => soft,
  accent: ({ accent }) => accent,
  // Without its background, what is cut out of a hand still has to be told from it.
  dial: ({ plate, ink }) => plate ?? over(ink),
};

const ALL = { ...NUMBERS, ...TEXTS, ...COLORS };
export const NAMES: Names = new Map<string, Kind>([
  ...Object.keys(NUMBERS).map((name) => [name, 'number'] as const),
  ...Object.keys(TEXTS).map((name) => [name, 'text'] as const),
  ...Object.keys(COLORS).map((name) => [name, 'color'] as const),
]);

/** What the functions need, and that a face cannot name. */
const DIAL = Symbol('dial');
const PLACES = Symbol('slots');
interface Hidden { [DIAL]: Dial; [PLACES]: Slots }
export const dialOf = (values: Values): Dial => (values as unknown as Hidden)[DIAL];
export const slotsOf = (values: Values): Slots => (values as unknown as Hidden)[PLACES];

/** The names on a dial. Each one is worked out when it is read, once. */
export function valuesOf(dial: Dial, slots: Slots): Values {
  const values = { [DIAL]: dial, [PLACES]: slots } as unknown as Values;
  const known = new Map<string, Value>();
  for (const [name, read] of Object.entries(ALL)) Object.defineProperty(values, name, { get: () => {
    let value = known.get(name);
    if (value === undefined) known.set(name, value = read(dial));
    return value;
  } });
  return values;
}

/** Adds names to a scope, without a change to the scope itself. */
export function withValues(values: Values, added: Readonly<Record<string, Value>>): Values {
  const inside = Object.create(values) as Values;
  // Not an assignment: a name that is only read in the scope around could not be given here.
  for (const [name, value] of Object.entries(added)) Object.defineProperty(inside, name, { value });
  return inside;
}

const calculation = (call: (...given: number[]) => number, count = 1, many = false) =>
  ({ takes: Array.from({ length: count }, () => 'number' as const), many, gives: 'number' as const, call: (_values: Values, ...given: number[]) => call(...given) });

export const FUNCTIONS: Functions = {
  min: calculation(Math.min, 2, true),
  max: calculation(Math.max, 2, true),
  abs: calculation(Math.abs),
  floor: calculation(Math.floor),
  round: calculation(Math.round),
  sqrt: calculation(Math.sqrt),
  sin: calculation((angle) => Math.sin(radians(angle))),
  cos: calculation((angle) => Math.cos(radians(angle))),
  clamp: calculation((value, low, high) => Math.min(high, Math.max(low, value)), 3),
  /** How far the edge is at an angle, less a distance inside it: a square dial is deeper in its corners. */
  edge: { takes: ['number', 'number'], gives: 'number', call: (values, angle, inset) => dialOf(values).pen.edge(radians(angle), inset) },
  /** Whether a small dial hides what is at an angle and a distance from the centre. */
  covered: { takes: ['number', 'number'], gives: 'number', call: (values, angle, distance) => truth(isCovered(dialOf(values), slotsOf(values), pointAt(radians(angle), distance))) },
  two: { takes: ['number'], gives: 'text', call: (_values, value) => two(Math.round(value)) },
  fade: { takes: ['color', 'number'], gives: 'color', call: (_values, color, opacity) => fade(color, Math.min(1, Math.max(0, opacity || 0))) },
  over: { takes: ['color'], gives: 'color', call: (_values, color) => over(color) },
};
