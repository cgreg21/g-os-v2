import assert from 'node:assert/strict';
import test from 'node:test';
import { readPlaces, withoutPlaces, withPlace } from '../src/window-memory/models/window-places.ts';

const frame = { x: 0.1, y: 0.2, width: 0.5, height: 0.5 };
const place = (options = {}) => ({ screen: 'DP-1', workspace: 1, maximized: false, zone: null, frame, ...options });

test('the places are read back, and those that are damaged are left out', () => {
  const good = { a: place(), b: place({ workspace: 0, frame: null, maximized: true }) };
  const bad = { c: place({ workspace: -1 }), d: place({ zone: { x: 0 } }), e: null, f: { ...place(), screen: 2 } };
  assert.deepEqual(readPlaces(JSON.stringify({ ...good, ...bad })), good);
  for (const text of ['nope', '[]', 'null']) assert.deepEqual(readPlaces(text), {});
});

test('a maximized window, or one in a zone, keeps the frame it had before', () => {
  const whole = { x: 0, y: 0, width: 1, height: 1 };
  const before = withPlace({}, 'a', place());
  assert.deepEqual(withPlace(before, 'a', place({ maximized: true, frame: whole })).a, place({ maximized: true }));
  assert.deepEqual(withPlace(before, 'a', place({ zone: whole, frame: whole })).a, place({ zone: whole }));
  assert.equal(withPlace({}, 'a', place({ maximized: true, frame: whole })).a.frame, null, 'never seen otherwise');
  assert.deepEqual(withPlace(before, 'a', place({ frame: whole })).a.frame, whole);
});

test('the oldest places are dropped, and those of ignored applications', () => {
  let places = {};
  for (let index = 0; index < 100; index++) places = withPlace(places, `app${index}`, place());
  places = withPlace(withPlace(places, 'app0', place()), 'new', place());
  assert.equal(Object.keys(places).length, 100);
  assert.ok(places.app0 && places.new && !places.app1);
  assert.deepEqual(Object.keys(withoutPlaces({ a: place(), b: place() }, ['a'])), ['b']);
});
