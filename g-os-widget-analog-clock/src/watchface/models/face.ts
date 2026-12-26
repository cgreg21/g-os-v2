/** Reads a `face.json` (FACES.md): what is wrong with it is told once and for all, then it only has to be drawn. */
import type { Rgba } from 'gnome-extension-framework/runtime';
import { SLOTS, type Dial, type Palette, type Slot, type Slots } from '../../app/dial.ts';
import { INFO_KINDS, type InfoKind } from '../../app/infos/readings.ts';
import { hexColor } from './expression.ts';
import { compileLayers, compileLet } from './layers.ts';
import { inside, isRecord, onlyKnown, PICTURE, problem, type Findings, type Place } from './properties.ts';
import { NAMES, valuesOf, withValues } from './vocabulary.ts';

export const FACE_FORMAT = 1;

export interface Face {
  readonly name: string;
  readonly palette: Palette;
  readonly slots: Slots;
  /** The picture of the background, that takes the shape of the dial. */
  readonly background: string | null;
  /** Every picture of the face, beside `face.json`. */
  readonly files: readonly string[];
  draw(dial: Dial): void;
}

/** Everything that is wrong with a face. */
export class FaceError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(problems.join('\n'));
  }
}

const KEYS = ['format', 'name', 'author', 'note', 'palette', 'colors', 'background', 'slots', 'let', 'layers'];

function readColor(value: unknown, place: Place): Rgba {
  try {
    return hexColor(String(value));
  } catch (error) {
    problem(place, (error as Error).message);
    return { red: 0, green: 0, blue: 0, alpha: 1 };
  }
}

function readPalette(value: unknown, place: Place): Palette {
  const { dial = null, ink = '', accent = '' } = isRecord(value) ? value : {};
  onlyKnown(isRecord(value) ? value : {}, ['dial', 'ink', 'accent'], place);
  if (dial !== null) readColor(dial, inside(place, 'dial'));
  readColor(ink, inside(place, 'ink'));
  readColor(accent, inside(place, 'accent'));
  return { dial, ink, accent } as Palette;
}

function readSlots(value: unknown, place: Place): Slots {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    problem(place, `il faut un objet avec ${SLOTS.join(', ')}`);
    return {};
  }
  onlyKnown(value, SLOTS, place);
  return Object.fromEntries(SLOTS.filter((name) => name in value).map((name): [string, Slot] => {
    const [slot, here] = [isRecord(value[name]) ? value[name] : {}, inside(place, name)];
    const { at, radius, info } = slot;
    onlyKnown(slot, ['at', 'radius', 'info'], here);
    const right = Array.isArray(at) && at.length === 2 && at.every(Number.isFinite) && typeof radius === 'number' && radius > 0;
    if (!right) problem(here, 'il faut "at": [x, y] et "radius", avec des nombres');
    else if (Math.hypot(at[0], at[1]) + radius > 1) problem(here, 'le petit cadran dépasse du grand');
    if (info !== undefined && !INFO_KINDS.includes(info as InfoKind)) problem(inside(here, 'info'), `il faut l’une des valeurs ${INFO_KINDS.join(', ')}`);
    return [name, { middle: right ? [at[0], at[1]] : [0, 0], radius: right ? radius : 0.1, ...(info === undefined ? {} : { info: info as InfoKind }) }];
  }));
}

/** The colours of the face beside its palette: they keep their value whatever the user chooses. */
function readColors(value: unknown, place: Place): Record<string, Rgba> {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    problem(place, 'il faut un objet {"nom": "#rrggbb"}');
    return {};
  }
  return Object.fromEntries(Object.entries(value).map(([name, color]) => {
    if (!/^[a-zA-Z_]\w{0,31}$/.test(name) || NAMES.has(name)) problem(inside(place, name), 'ce nom est déjà pris ou n’est pas permis');
    return [name, readColor(color, inside(place, name))];
  }));
}

/** Without its own `infos` layer, a face has its small dials under its first hand. */
function withInfos(layers: unknown): unknown {
  if (!Array.isArray(layers)) return layers;
  const hand = layers.findIndex((layer) => isRecord(layer) && layer.type === 'hand');
  return hand < 0 ? [...layers, { type: 'infos' }] : [...layers.slice(0, hand), { type: 'infos' }, ...layers.slice(hand)];
}

/** Compiles a parsed `face.json`. Throws a FaceError with everything that is wrong. */
export function compileFace(value: unknown): Face {
  if (!isRecord(value)) throw new FaceError(['face.json : il faut un objet']);
  const findings: Findings = { problems: [], files: new Set(), shapes: 0, infos: false };
  const root: Place = { path: '', names: NAMES, findings };
  if (value.format !== FACE_FORMAT) problem(inside(root, 'format'), typeof value.format === 'number' && value.format > FACE_FORMAT
    ? `ce cadran demande une version plus récente de l’horloge (format ${value.format})` : `il faut ${FACE_FORMAT}`);
  onlyKnown(value, KEYS, root);
  if (typeof value.name !== 'string' || !value.name.trim()) problem(inside(root, 'name'), 'est obligatoire');
  const palette = readPalette(value.palette, inside(root, 'palette'));
  const slots = readSlots(value.slots, inside(root, 'slots'));
  const colors = readColors(value.colors, inside(root, 'colors'));
  const { background = null } = value;
  if (background !== null && (typeof background !== 'string' || !PICTURE.test(background))) problem(inside(root, 'background'), 'il faut le nom d’une image PNG, placée à côté de face.json');
  else if (background !== null) findings.files.add(background as string);
  const names = new Map([...NAMES, ...Object.keys(colors).map((name) => [name, 'color'] as const)]);
  const { place, scope } = compileLet(value.let, { ...root, names });
  const compile = (layers: unknown, into: Findings) => compileLayers(layers, inside({ ...place, findings: into }, 'layers'));
  let draw = compile(value.layers, findings);
  if (findings.problems.length > 0) throw new FaceError(findings.problems);
  if (!findings.infos && Object.keys(slots).length > 0) draw = compile(withInfos(value.layers), { ...findings, shapes: 0 });
  return {
    name: value.name as string, palette, slots, background: background as string | null, files: [...findings.files],
    draw: (dial) => draw(scope(withValues(valuesOf(dial, slots), colors))),
  };
}
