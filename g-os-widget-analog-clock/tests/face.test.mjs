import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { drawClock } from '../dist/app/analog-face.js';
import { compileFace, FaceError } from '../dist/watchface/models/face.js';
import { FACES } from './support/faces.mjs';

const base = { format: 1, name: 'Essai', palette: { dial: '#000000', ink: '#ffffff', accent: '#ff0000' }, layers: [] };
const face = (changes) => compileFace({ ...base, ...changes });
const problems = (changes) => {
  try { face(changes); } catch (error) {
    assert.ok(error instanceof FaceError, String(error));
    return error.problems.join('\n');
  }
  return '';
};
const area = { get_theme_node: () => ({ get_foreground_color: () => ({ red: 255, green: 255, blue: 255, alpha: 255 }) }) };
const config = { face: '', shape: 'round', color: '#ffffff', 'accent-color': '#ff453a', 'show-face': true, 'show-seconds': true };

/** What a face asks of Cairo: the name of each call with its numbers. */
function calls(compiled, { changes = {}, side = 200, infos = {}, now = new Date(2026, 5, 24, 15, 30, 15) } = {}) {
  const made = [];
  const context = new Proxy({}, { get: (_target, name) => (...given) => {
    made.push([name, ...given]);
    return name === 'textExtents' ? { xBearing: 0, yBearing: 0, width: 0, height: 0 } : undefined;
  } });
  drawClock({ face: compiled, pictures: new Map() }, { ...config, ...changes }, now, infos)(context, side, side, area);
  return made;
}
const texts = (compiled, options) => calls(compiled, options).filter(([name]) => name === 'showText').map(([, text]) => text);

test('every face of the options is a folder of the package, with its picture and its name', () => {
  const { configuration } = JSON.parse(readFileSync(new URL('../widget.json', import.meta.url), 'utf8'));
  const { choices, labels, pictures } = configuration.find(({ key }) => key === 'face');
  assert.deepEqual([...choices].sort(), Object.keys(FACES).sort());
  assert.deepEqual(labels, choices.map((id) => FACES[id].name));
  assert.deepEqual(pictures, choices.map((id) => `assets/faces/${id}/preview.png`));
  for (const picture of pictures) assert.ok(existsSync(new URL(`../${picture}`, import.meta.url)), picture);
});

test('the examples of the documentation are right', () => {
  const folder = new URL('../examples/', import.meta.url);
  for (const id of readdirSync(folder)) assert.ok(compileFace(JSON.parse(readFileSync(new URL(`${id}/face.json`, folder), 'utf8'))).name, id);
  const documentation = readFileSync(new URL('../FACES.md', import.meta.url), 'utf8');
  const faces = [...documentation.matchAll(/```json\n([\s\S]*?)```/g)].map(([, text]) => JSON.parse(text)).filter((value) => value.format);
  assert.ok(faces.length > 0);
  for (const value of faces) assert.ok(compileFace(value).name);
});

test('no face gives Cairo something that is not a number, whatever the size, the shape and the options', () => {
  for (const [id, compiled] of Object.entries(FACES)) for (const side of [1, 24, 48, 300]) for (const changes of [{}, { shape: 'square', 'show-face': false, 'show-seconds': false }])
    for (const [name, ...given] of calls(compiled, { side, changes })) for (const value of given) assert.ok(typeof value !== 'number' || Number.isFinite(value), `${id} ${side} ${name}`);
});

test('a layer is repeated, on a count or on lists, with the names it adds', () => {
  assert.deepEqual(texts(face({ layers: [{ type: 'text', repeat: 4, if: 'i != 1', let: { double: 'i * 2', more: 'double + 1' }, text: '{more}', size: 0.1 }] })), ['1', '5', '7']);
  assert.deepEqual(texts(face({ layers: [{ type: 'text', repeat: { day: ['L', 'M'], x: [1, 2] }, text: '{day}{x}{i}', size: 0.1 }] })), ['L10', 'M21']);
  // The name of a repetition does not leave it.
  assert.deepEqual(texts(face({ let: { i: '9' }, layers: [{ type: 'group', repeat: 2, layers: [{ type: 'text', repeat: 2, text: '{i}', size: 0.1 }, { type: 'text', text: '{i}', size: 0.1 }] }, { type: 'text', text: '{i}', size: 0.1 }] })),
    ['0', '1', '0', '0', '1', '1', '9']);
  assert.match(problems({ layers: [{ type: 'disc', radius: 'i' }] }), /layers\[0\]\.radius : « i » n’existe pas/);
});

test('the time and the options of the user have names', () => {
  const compiled = face({ layers: [{ type: 'text', text: '{hour} {hour12} {two(minute)} {second} {weekday.long} {hourAngle} {seconds} {plate} {square} {info.top}', size: 0.1 }] });
  assert.deepEqual(texts(compiled), ['15 3 30 15 mercredi 105 1 1 0 0']);
  assert.deepEqual(texts(compiled, { changes: { 'show-seconds': false, 'show-face': false, shape: 'square' } }), ['15 3 30 15 mercredi 105 0 0 1 0']);
});

test('the second hand is there only when the user wants it', () => {
  const compiled = face({ layers: [{ type: 'hand', show: 'second', length: 0.8, width: 0.02 }] });
  const lines = (changes) => calls(compiled, { changes }).filter(([name]) => name === 'lineTo').length;
  assert.deepEqual([lines({}), lines({ 'show-seconds': false })], [1, 0]);
});

test('the small dials are under the hands when the face does not say where they are', () => {
  const layers = [{ type: 'text', text: 'avant', size: 0.1 }, { type: 'hand', show: 'hour', length: 0.5, width: 0.1 }, { type: 'text', text: 'après', size: 0.1 }];
  const infos = { top: { glyph: 'cpu', text: 'info', line: '' } };
  assert.deepEqual(texts(face({ slots: { top: { at: [0, -0.4], radius: 0.2 } }, layers }), { infos }), ['avant', 'info', 'après']);
  assert.deepEqual(texts(face({ slots: { top: { at: [0, -0.4], radius: 0.2 } }, layers: [...layers, { type: 'infos' }] }), { infos }), ['avant', 'après', 'info']);
});

test('everything that is wrong is told, with its place', () => {
  const told = problems({ name: '', palette: { ink: 'red', accent: '#ffffff' }, slots: { top: { at: [0, -0.9], radius: 0.4 } }, layers: [{ type: 'disk' }, { type: 'disc', raduis: 1, radius: 0.1 },
    { type: 'group', layers: [{ type: 'image', file: '../secret.png', width: 1 }, { type: 'line', angle: 0, to: 1 }] }] });
  for (const message of ['name : est obligatoire', 'palette.ink : « red »', 'slots.top : le petit cadran dépasse', 'layers[0].type : il faut l’un des types', 'layers[1].raduis : cette propriété n’existe pas',
    'layers[2].layers[0].file : il faut le nom d’une image', 'layers[2].layers[1].width : est obligatoire']) assert.ok(told.includes(message), message);
  assert.match(problems({ format: 2 }), /version plus récente/);
  for (const value of [null, [], 'x', 3]) assert.throws(() => compileFace(value), FaceError);
});

test('a face cannot slow the desktop down', () => {
  const nested = (depth) => (depth === 0 ? { type: 'disc', radius: 0.1 } : { type: 'group', layers: [nested(depth - 1)] });
  assert.equal(problems({ layers: [nested(8)] }), '');
  assert.match(problems({ layers: [nested(9)] }), /pas plus de 8 groupes/);
  assert.match(problems({ layers: [{ type: 'group', repeat: 100, layers: [{ type: 'disc', repeat: 100, radius: 0.1 }] }] }), /plus de 4000 formes/);
  assert.match(problems({ layers: [{ type: 'disc', repeat: 1e9, radius: 0.1 }] }), /repeat/);
});
