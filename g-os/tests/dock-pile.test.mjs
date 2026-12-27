import assert from 'node:assert/strict';
import test from 'node:test';
import { DOT_SPACE, iconAlignment, NAME_GAP, nameFill, nameRoom, PILE_MARGIN, pileExtent, rowHeight } from '../src/dock/models/dock-pile.ts';

const options = { 'icon-size': 48, 'text-size': 12, spacing: 6 };

test('the icons of a pile are over the icon of the Dock', () => {
  // The popup is put so that this part of its width is over the middle of the Dock icon.
  const width = 300;
  assert.equal(iconAlignment(width, 48) * width, width - PILE_MARGIN - DOT_SPACE - 24);
  assert.equal(iconAlignment(0, 48), 0.5);
});

test('a name takes the room left of its icon, and stays readable at the edge of the screen', () => {
  assert.equal(nameRoom(900, 0, 48), 260);
  assert.equal(nameRoom(1100, 1000, 48), 80);
  assert.equal(nameRoom(200, 0, 48), 200 - 24 - NAME_GAP - 2 * PILE_MARGIN);
  assert.equal(nameRoom(Infinity, 0, 48), 260);
});

test('a row is as high as its icon, or as a large text', () => {
  assert.equal(rowHeight(options), 48);
  assert.equal(rowHeight({ ...options, 'icon-size': 16, 'text-size': 20 }), 36);
});

test('a pile scrolls only when the screen is too low, with a row cut in two at the end', () => {
  assert.deepEqual(pileExtent(10, options, 960), { seen: 10, scroll: 0 });
  assert.deepEqual(pileExtent(30, options, 960), { seen: 14, scroll: Math.round(13.5 * 54) + PILE_MARGIN });
});

test('a blurred name lets the blur show and stays readable over a white wallpaper', () => {
  const fill = nameFill({ red: 37, green: 38, blue: 43, alpha: 209 });
  assert.match(fill, /^rgba\(37, 38, 43, 0\.\d+\)$/);
  const alpha = Number(fill.match(/[\d.]+(?=\)$)/)[0]);
  const light = (value) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
  const luminance = ([red, green, blue]) => 0.2126 * light(red) + 0.7152 * light(green) + 0.0722 * light(blue);
  const background = [37, 38, 43].map((value) => value * alpha + 255 * (1 - alpha));
  assert.ok((luminance([239, 235, 227]) + 0.05) / (luminance(background) + 0.05) >= 4.5);
});

test('the background of a name is left alone when it is opaque, or lighter already', () => {
  assert.equal(nameFill({ red: 0, green: 0, blue: 0, alpha: 255 }), null);
  assert.equal(nameFill({ red: 0, green: 0, blue: 0, alpha: 100 }), null);
  // Its own result: the new style asks again.
  assert.equal(nameFill({ red: 0, green: 0, blue: 0, alpha: Math.round(0.7 * 255) }), null);
});
