/** The layers of a face: what each type draws, and what all of them share (`repeat`, `let`, `if`). */
import { moonOutline, type Point } from '../../app/dial-geometry.ts';
import { sword } from '../../app/dial.ts';
import { drawInfos } from '../../app/infos/small-dial.ts';
import { parseExpression, type Kind, type Values } from './expression.ts';
import { angle, color, flag, inside, isRecord, length, number, onlyKnown, picture, point, points, problem, text, word, type Place, type Property, type Read } from './properties.ts';
import { dialOf, FUNCTIONS, slotsOf, withValues } from './vocabulary.ts';

export type Draw = (values: Values) => void;

interface LayerType {
  readonly properties: Readonly<Record<string, Property<any>>>;
  compile(reads: Readonly<Record<string, Read<any>>>): Draw;
}

/** A type of layer: its properties, then what draws them once they are read. */
function layer<P extends Record<string, Property<any>>>(properties: P,
  draw: (read: { readonly [Key in keyof P]: P[Key] extends Property<infer T> ? T : never }, values: Values) => void): LayerType {
  return {
    properties,
    compile: (reads) => {
      const entries = Object.entries(reads);
      return (values) => draw(Object.fromEntries(entries.map(([key, read]) => [key, read(values)])) as Parameters<typeof draw>[0], values);
    },
  };
}

const HANDS = { hour: 'hourAngle', minute: 'minuteAngle', second: 'secondAngle' } as const;

const TYPES: Readonly<Record<string, LayerType>> = {
  mark: layer({ angle: angle(), inset: number(0), length: length(), width: length(), round: flag(false), color: color('ink') },
    (it, values) => dialOf(values).pen.mark(it.angle, it.inset, it.length, it.width, it.color, it.round)),
  line: layer({ angle: angle(), from: number(0), to: number(), at: point([0, 0]), width: length(), round: flag(true), color: color('ink') },
    (it, values) => dialOf(values).pen.ray(it.angle, it.from, it.to, it.width, it.color, it.round, it.at)),
  hand: layer({ show: word<keyof typeof HANDS>(['hour', 'minute', 'second']), shape: word(['line', 'sword'], 'line'), length: length(), tail: number(0), width: length(), round: flag(true), color: color('ink') },
    (it, values) => {
      const { pen, seconds } = dialOf(values);
      if (it.show === 'second' && !seconds) return;
      const turned = ((values[HANDS[it.show]] as number) * Math.PI) / 180;
      if (it.shape === 'sword') sword(pen, turned, it.length, it.width, it.color);
      else pen.ray(turned, -it.tail, it.length, it.width, it.color, it.round);
    }),
  disc: layer({ at: point([0, 0]), radius: length(), color: color('ink') },
    (it, values) => dialOf(values).pen.disc(it.at, it.radius, it.color)),
  ring: layer({ at: point([0, 0]), radius: length(), width: length(), color: color('ink') },
    (it, values) => dialOf(values).pen.ring(it.at, it.radius, it.width, it.color)),
  arc: layer({ at: point([0, 0]), radius: length(), width: length(), from: angle(0), to: angle(), color: color('ink') },
    (it, values) => { if (it.to > it.from) dialOf(values).pen.arc(it.at, it.radius, it.width, it.color, it.from, it.to); }),
  band: layer({ inset: number(0), width: length(), from: angle(0), to: angle(), color: color('ink') },
    (it, values) => dialOf(values).pen.band(it.inset, it.width, it.color, it.from, Math.min(it.to, it.from + Math.PI * 2))),
  outline: layer({ inset: number(0), width: length(), color: color('ink') },
    (it, values) => dialOf(values).pen.outline(it.inset, it.width, it.color)),
  box: layer({ at: point([0, 0]), width: length(), height: length(), corner: length(0), stroke: length(0), color: color('ink') },
    (it, values) => {
      const { pen } = dialOf(values);
      const corner = Math.min(it.corner, it.width / 2, it.height / 2);
      if (it.stroke > 0) pen.frame(it.at, it.width, it.height, corner, it.stroke, it.color);
      else pen.pill(it.at, it.width, it.height, corner, it.color);
    }),
  polygon: layer({ points: points(), at: point([0, 0]), angle: angle(0), color: color('ink') },
    (it, values) => dialOf(values).pen.polygon(it.points, it.color, it.angle, it.at)),
  text: layer({ text: text(), at: point([0, 0]), size: length(), bold: flag(true), font: word(null, 'sans-serif'), color: color('ink') },
    (it, values) => { if (it.size > 0) dialOf(values).pen.text(it.text, it.at, it.size, it.color, it.bold, it.font); }),
  moon: layer({ at: point([0, 0]), radius: length(), color: color('ink') },
    (it, values) => dialOf(values).pen.polygon(moonOutline(values.moon as number).map(([x, y]): Point => [x * it.radius, y * it.radius]), it.color, 0, it.at)),
  image: layer({ file: picture(), at: point([0, 0]), width: length(), pivot: point([0.5, 0.5]), angle: angle(0), opacity: number(1) },
    (it, values) => dialOf(values).pen.image(it.file, it.at, it.width, it.pivot, it.angle, it.opacity)),
  infos: layer({ ground: color('fade(ink, 0.1)'), ink: color('ink'), accent: color('accent') },
    (it, values) => drawInfos(dialOf(values), slotsOf(values), it)),
  group: {
    properties: { at: point([0, 0]), angle: angle(0), layers: (value, place) => { const draw = compileLayers(value, place); return () => draw; } },
    compile: ({ at, angle: turned, layers }) => (values) => {
      const { pen } = dialOf(values);
      pen.group(at!(values), turned!(values), () => layers!(values)(values));
    },
  },
};

/** What a face can draw at each second without slowing down the desktop. */
const MOST_SHAPES = 4000;
const MOST_REPEATS = 360;
const DEEPEST = 8;
const NAME = /^[a-zA-Z_]\w{0,31}$/;

type Scope = (values: Values) => Values;

/** The names a face adds, each one with the ones before it. */
export function compileLet(value: unknown, place: Place): { readonly place: Place; readonly scope: Scope } {
  if (value === undefined) return { place, scope: (values) => values };
  if (!isRecord(value)) {
    problem(inside(place, 'let'), 'il faut un objet {"nom": "expression"}');
    return { place, scope: (values) => values };
  }
  const names = new Map(place.names);
  const reads: [string, Read<any>][] = [];
  for (const [name, source] of Object.entries(value)) {
    const here = inside(inside({ ...place, names }, 'let'), name);
    if (!NAME.test(name)) problem(here, 'un nom a des lettres, des chiffres et « _ »');
    try {
      const { kind, read } = parseExpression(String(source), new Map(names), FUNCTIONS);
      names.set(name, kind);
      reads.push([name, read]);
    } catch (error) {
      problem(here, error instanceof Error ? error.message : String(error));
      names.set(name, 'number');
    }
  }
  return { place: { ...place, names }, scope: (values) => reads.reduce((scope, [name, read]) => withValues(scope, { [name]: read(scope) }), values) };
}

interface Repetition { readonly place: Place; readonly count: number; readonly at: (index: number) => Record<string, number | string> }

/** `repeat` is a count, or lists of the same length: one value of each for each time. `i` counts from 0. */
function compileRepeat(value: unknown, place: Place): Repetition | null {
  if (value === undefined) return null;
  const here = inside(place, 'repeat');
  const names = new Map<string, Kind>([...place.names, ['i', 'number']]);
  const once = { place: { ...place, names }, count: 1, at: () => ({ i: 0 }) };
  if (Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MOST_REPEATS) return { place: { ...place, names }, count: value as number, at: (i) => ({ i }) };
  const lists = isRecord(value) ? Object.entries(value) : [];
  const count = Array.isArray(lists[0]?.[1]) ? lists[0][1].length : 0;
  if (count < 1 || count > MOST_REPEATS) {
    problem(here, `il faut un nombre entier de 1 à ${MOST_REPEATS}, ou des listes de valeurs`);
    return once;
  }
  for (const [name, list] of lists) {
    const kind = Array.isArray(list) ? typeof list[0] : '';
    if (!NAME.test(name) || !Array.isArray(list) || list.length !== count || !['number', 'string'].includes(kind) || list.some((one) => typeof one !== kind)) {
      problem(inside(here, name), 'les listes ont la même longueur, et chacune n’a que des nombres ou que des textes');
      return once;
    }
    names.set(name, kind === 'number' ? 'number' : 'text');
  }
  return { place: { ...place, names }, count, at: (i) => ({ i, ...Object.fromEntries(lists.map(([name, list]) => [name, (list as (number | string)[])[i]!])) }) };
}

/** How many times what is at a place is drawn, and how many groups hold it. */
interface Nested extends Place { readonly times?: number; readonly depth?: number }

function compileLayer(value: unknown, place: Nested): Draw {
  const nothing: Draw = () => undefined;
  const type = isRecord(value) && typeof value.type === 'string' && Object.hasOwn(TYPES, value.type) ? TYPES[value.type]! : null;
  if (!isRecord(value) || !type) {
    problem(inside(place, 'type'), `il faut l’un des types ${Object.keys(TYPES).join(', ')}`);
    return nothing;
  }
  const { repeat, let: added, if: condition, type: name, note: _note, ...given } = value;
  onlyKnown(given, Object.keys(type.properties), place);
  const repetition = compileRepeat(repeat, place);
  const { place: named, scope } = compileLet(added, repetition?.place ?? place);
  const shown = flag(true)(condition, inside(named, 'if'));
  const within: Nested = { ...named, times: (place.times ?? 1) * (repetition?.count ?? 1), depth: (place.depth ?? 0) + 1 };
  if (name === 'infos') place.findings.infos = true;
  if (name !== 'group') place.findings.shapes += within.times!;
  const draw = type.compile(Object.fromEntries(Object.entries(type.properties).map(([key, property]) => [key, property(given[key], inside(within, key))])));
  const once: Draw = (values) => {
    const inner = scope(values);
    if (shown(inner)) draw(inner);
  };
  if (!repetition) return once;
  return (values) => { for (let index = 0; index < repetition.count; index++) once(withValues(values, repetition.at(index))); };
}

export function compileLayers(value: unknown, place: Nested): Draw {
  if (!Array.isArray(value) || (place.depth ?? 0) > DEEPEST) {
    problem(place, Array.isArray(value) ? `pas plus de ${DEEPEST} groupes l’un dans l’autre` : 'il faut une liste de calques');
    return () => undefined;
  }
  const draws = value.map((one, index) => compileLayer(one, inside(place, index)));
  if (place.findings.shapes > MOST_SHAPES) {
    problem(place, `le cadran dessine plus de ${MOST_SHAPES} formes`);
    place.findings.shapes = 0;
  }
  return (values) => { for (const draw of draws) draw(values); };
}
