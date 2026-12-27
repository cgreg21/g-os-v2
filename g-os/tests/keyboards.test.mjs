import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyboardOf, layoutFor, readKeyboards, rememberKeyboards } from '../dist/keyboards/models/keyboards.js';

const device = (name, vendor, product, keys, pointer = false) => ({ name, vendor, product, keys, pointer });
const FULL = '402000007 ff803078f800d001 feffffdfffcfffff fffffffffffffffe';
const builtIn = keyboardOf(device('AT Translated Set 2 keyboard', 1, 1, FULL));
const outer = keyboardOf(device('       Clavier 2,4GHz', 0x3151, 0x4011, `1000000000007 ff9f207ac14057ff febeffdfffefffff fffffffffffffffe`));
const mouse = keyboardOf(device('Souris', 0x046d, 0x4069, FULL, true));

test('a keyboard is what types letters, not a power button or volume keys', () => {
  assert.deepEqual(builtIn, { id: '0001:0001', title: 'Clavier de l’ordinateur', pointer: false });
  assert.deepEqual(outer, { id: '3151:4011', title: 'Clavier 2,4GHz', pointer: false });
  assert.equal(mouse.pointer, true);
  assert.equal(keyboardOf(device('Power Button', 0, 1, '8000 10000000000000 0')), null);
  assert.equal(keyboardOf(device('Consumer Control', 0x3151, 0x4011, '3f00733fff 0 0 19ed68000004400 10000002')), null);
  assert.equal(keyboardOf(device('Sans rien', 0, 0, '')), null);
});

test('one keyboard made of several devices is kept once, and what is stored is checked', () => {
  const again = keyboardOf(device('Clavier 2,4GHz Keyboard', 0x3151, 0x4011, '7 ff80000000000454 80b0ffcd01cfffff febffbffdffffffe'));
  const known = rememberKeyboards([outer], [again, builtIn]);
  assert.deepEqual(known, [outer, builtIn]);
  assert.deepEqual(readKeyboards(JSON.stringify(known)), known);
  assert.deepEqual(readKeyboards('oups'), []);
  assert.deepEqual(readKeyboards('[1, {"id": 2}, null]'), []);
});

test('each keyboard gets its layout, the others the first one, and a mouse changes nothing', () => {
  const sources = ['xkb:us+alt-intl', 'xkb:azerty_hybrid'];
  const layouts = { [outer.id]: 'xkb:azerty_hybrid' };
  assert.equal(layoutFor(outer, layouts, sources), 'xkb:azerty_hybrid');
  assert.equal(layoutFor(builtIn, layouts, sources), 'xkb:us+alt-intl');
  assert.equal(layoutFor(mouse, layouts, sources), null);
  assert.equal(layoutFor(mouse, { [mouse.id]: sources[1] }, sources), sources[1]);
  assert.equal(layoutFor(builtIn, {}, sources), null);
  assert.equal(layoutFor(outer, layouts, ['xkb:us+alt-intl']), 'xkb:us+alt-intl');
});
