import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactName, compactSizes, glyphSize, pictureBox, pictureTextSize, primaryControl, textSize, zoomClasses } from '../dist/widget-system/models/compact-view.js';
import { presenceOf } from '../dist/widget-system/models/presence.js';

test('a picture fills the square format, and leaves a margin in the large one', () => {
  assert.deepEqual([compactSizes(48, true, 1, 0).picture, compactSizes(48, false, 3, 0).picture], [48, 40]);
  // g-os shrinks what is drawn for 40 px.
  assert.equal(compactSizes(24, false, 3, 0).picture, 32);
});

test('the controls fit beside the picture, at every length and size', () => {
  for (const size of [40, 48, 64, 96]) {
    for (const [length, controls] of [[2.5, 1], [3, 3], [3.5, 4]]) {
      const { picture, control, title, detail } = compactSizes(size, false, length, controls);
      assert.ok(controls * (control + 4) <= size * length - picture - 22, `${size}, ${length}: ${control}`);
      assert.ok(control >= 14 && title + detail < size, `${size}, ${length}`);
    }
  }
});

test('a text fits in its picture, whatever its length and its lines', () => {
  for (const place of ['plain', 'ring', 'icon']) {
    for (const text of ['7', '44 %', '02:36', '09\n41', '↓5,8M\n↑885K']) {
      const size = pictureTextSize(text, 64, place);
      const lines = text.split('\n');
      assert.ok(Math.max(...lines.map((line) => line.length)) * size * 0.6 <= 64 * 0.84 + 0.01, `${place} ${text}`);
      assert.ok(lines.length * size * 1.2 <= 64, `${place} ${text}`);
    }
  }
  assert.ok(pictureTextSize('44 %', 64, 'ring') < pictureTextSize('44 %', 64, 'plain'));
});

test('an icon is smaller in a ring or above a text, and larger in full colour', () => {
  const alone = { ring: false, text: false, colored: false };
  const size = (options, place = 'square') => glyphSize(64, place, { ...alone, ...options });
  assert.ok(size({ ring: true }) < size({ text: true }) && size({ text: true }) < size({}) && size({}) < size({ colored: true }));
  assert.equal(glyphSize(18, 'line', alone), 16);
});

test('the name is the title and the detail, unless the widget gives one', () => {
  assert.equal(compactName({ title: '2 à faire', detail: 'Envoyer' }), '2 à faire — Envoyer');
  assert.equal(compactName({ title: '21°', name: 'Paris — 21°' }), 'Paris — 21°');
  assert.equal(compactName({}), '');
});

test('the only button of the bar is the primary one, when it can be used', () => {
  const control = (primary, enabled) => ({ icon: 'x', name: 'x', primary, enabled, run: () => {} });
  const play = control(true);
  assert.equal(primaryControl({ controls: [control(false), play] }), play);
  assert.equal(primaryControl({ controls: [control(true, false)] }), null);
  assert.equal(primaryControl({}), null);
});

test('a widget without data leaves its place, or its icon while the layout is edited', () => {
  assert.deepEqual([presenceOf(false, false), presenceOf(false, true)], ['widget', 'widget']);
  assert.deepEqual([presenceOf(true, false), presenceOf(true, true)], ['absent', 'icon']);
});

test('a zoom replaces the one before, and leaves the other classes', () => {
  assert.equal(zoomClasses('g-os-compact g-os-compact-large', 2), 'g-os-compact g-os-compact-large g-os-compact-zoom-2');
  assert.equal(zoomClasses('g-os-compact g-os-compact-zoom-2 g-os-widget-surface-dock', 3), 'g-os-compact g-os-widget-surface-dock g-os-compact-zoom-3');
  assert.equal(zoomClasses('g-os-compact g-os-compact-zoom-4', 1), 'g-os-compact');
  assert.equal(zoomClasses('', 1), '');
});

test('the texts of the large format are sizes of the em of the view', () => {
  assert.equal(textSize(16), 'font-size: 1em;');
  assert.equal(textSize(13), 'font-size: 0.8125em;');
  assert.equal(pictureBox(40, 8), 'width: 2.5em; height: 2.5em; border-radius: 0.5em;');
});
