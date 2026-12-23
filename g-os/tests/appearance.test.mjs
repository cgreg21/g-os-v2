import assert from 'node:assert/strict';
import test from 'node:test';
import { isNight, sunHeight } from '../src/appearance/models/sun.ts';
import { pairedTheme, readPlace } from '../src/appearance/models/theme-pair.ts';

const utc = (...parts) => new Date(Date.UTC(...parts));

test('the sun rises and sets when it does in Paris, at the solstices', () => {
  const paris = [48.8566, 2.3522];
  // From the published times: 07:41 and 15:56 in universal time on 2026-12-21, 03:47 and 19:58 on 2026-06-21.
  for (const [month, rise, set] of [[11, [7, 41], [15, 56]], [5, [3, 47], [19, 58]]]) {
    assert.equal(isNight(utc(2026, month, 21, rise[0], rise[1] - 4), ...paris), true);
    assert.equal(isNight(utc(2026, month, 21, rise[0], rise[1] + 4), ...paris), false);
    assert.equal(isNight(utc(2026, month, 21, set[0], set[1] - 4), ...paris), false);
    assert.equal(isNight(utc(2026, month, 21, set[0], set[1] + 4), ...paris), true);
  }
});

test('the sun is overhead on the equator at an equinox, and never sets on a polar summer', () => {
  assert.ok(sunHeight(utc(2026, 2, 20, 12, 7), 0, 0) > 89);
  assert.equal(isNight(utc(2026, 5, 21, 0), 78.2, 15.6), false);
  assert.equal(isNight(utc(2026, 11, 21, 12), 78.2, 15.6), true);
});

test('a theme changes for its other version when there is one', () => {
  const has = (...names) => (name) => names.includes(name);
  const both = has('RougeEncre', 'RougeEncre-Dark');
  assert.equal(pairedTheme('RougeEncre', true, both), 'RougeEncre-Dark');
  assert.equal(pairedTheme('RougeEncre-Dark', false, both), 'RougeEncre');
  assert.equal(pairedTheme('RougeEncre-Dark', true, both), 'RougeEncre-Dark');
  assert.equal(pairedTheme('WhiteSur-Dark', false, has('WhiteSur-Light', 'WhiteSur-Dark')), 'WhiteSur-Light');
  assert.equal(pairedTheme('adw-gtk3', true, has('adw-gtk3', 'adw-gtk3-dark')), 'adw-gtk3-dark');
  assert.equal(pairedTheme('Space', true, has('Space')), 'Space');
  assert.equal(pairedTheme('', true, both), '');
});

test('the place kept is only used for its city', () => {
  const text = JSON.stringify({ city: 'Brest', latitude: 48.4, longitude: -4.5 });
  assert.equal(readPlace(text, 'Brest').latitude, 48.4);
  assert.equal(readPlace(text, 'Paris'), null);
  assert.equal(readPlace('', 'Brest'), null);
  assert.equal(readPlace('{"city":"Brest"}', 'Brest'), null);
});
