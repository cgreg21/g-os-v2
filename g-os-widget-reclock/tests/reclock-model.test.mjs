import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, elementStyle, fontFamily, layoutSettings, visibleElements } from '../dist/services/reclock-config.js';
import { applyCase, reclockTexts, separated, timePattern } from '../dist/services/reclock-texts.js';
import { gapShifts } from '../dist/services/reclock-gaps.js';
import { ReclockBlur } from '../dist/services/reclock-blur.js';
import { fitScale, fixedSize, marginStyle, SCALE_MAX, SCALE_MIN, textStyle } from '../dist/services/reclock-style.js';

const manifest = JSON.parse(readFileSync(new URL('../widget.json', import.meta.url), 'utf8'));

// Echoes the pattern so the tests can check which pattern was requested.
const echo = { format: (pattern) => `[${pattern}]` };

/** Every default, as the manifest declares it. */
const manifestDefaults = Object.fromEntries(manifest.configuration.map((field) => [field.key, field.default]));

test('the manifest and the code agree on every default', () => {
  assert.deepEqual(Object.keys(DEFAULTS).sort(), Object.keys(manifestDefaults).sort());
  for (const [key, value] of Object.entries(DEFAULTS)) assert.equal(manifestDefaults[key], value, key);
});

test('every choice of a select is one the code understands', () => {
  const weights = manifest.configuration.find((field) => field.key === 'day-weight').choices;
  assert.equal(weights.length, 7);
  for (const field of manifest.configuration.filter((item) => item.type === 'color')) {
    assert.match(field.default, /^#[0-9a-f]{6}([0-9a-f]{2})?$/i, `${field.key} default is a colour`);
  }
});

test('the blur leaves only a part of the colour, and only while it is shown', () => {
  const style = elementStyle({ ...DEFAULTS, 'time-blur': true, 'time-color': '#ffffff', 'time-opacity': 50, 'time-blur-tint': 40 }, 'time');
  assert.equal(style.blur, true);
  assert.equal(style.blurRadius, 12);
  const usual = textStyle(style, 1);
  assert.equal(textStyle(style, 1, false), usual);
  assert.equal(textStyle(style, 1, true), textStyle({ ...style, opacity: 20 }, 1));
  assert.notEqual(textStyle(style, 1, true), usual);
});

test('each element that wants a blur asks for it once, and follows whether it is shown', () => {
  const blur = new ReclockBlur();
  const config = { ...DEFAULTS, 'time-blur': true, 'time-blur-radius': 20, 'secondary-blur': true };
  const labels = [{ style_class: 'g-os-reclock-day' }, { style_class: 'g-os-reclock-time' }, { style_class: 'g-os-reclock-secondary' }];
  const asked = [];
  const api = { blurText: (label, radius, changed) => { asked.push([label, radius, changed]); changed(true); } };
  blur.follow(api, config, 'desktop', []);
  blur.follow(api, config, 'desktop', labels);
  blur.follow(api, config, 'desktop', labels);
  // The secondary time is not displayed.
  assert.deepEqual(asked.map(([label, radius]) => [label, radius]), [[labels[1], 20]]);
  assert.equal(blur.behind('time'), true);
  assert.equal(blur.behind('day'), false);
  asked[0][2](false);
  assert.equal(blur.behind('time'), false);
  // An older g-os.
  const without = new ReclockBlur();
  without.follow({}, config, 'desktop', labels);
  assert.equal(without.behind('time'), false);
});

test('the manifest stays within the limits of g-os', () => {
  assert.ok(manifest.configuration.length <= 128);
  assert.equal(manifest.version, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
});

test('time patterns follow the hour format and the seconds option', () => {
  assert.equal(timePattern('24 h', false), '%H:%M');
  assert.equal(timePattern('24 h', true), '%H:%M:%S');
  assert.equal(timePattern('12 h', false), '%I:%M %p');
  assert.equal(timePattern('12 h', true), '%I:%M:%S %p');
  assert.equal(timePattern('Systeme', false), undefined);
});

test('the time separator replaces the colons', () => {
  assert.equal(separated('10:45', ':'), '10:45');
  assert.equal(separated('10:45', 'h'), '10h45');
  assert.equal(separated('10:45', ''), '1045');
});

test('the casing applies to day and date', () => {
  assert.equal(applyCase('mercredi 3 décembre', 'Majuscules'), 'MERCREDI 3 DÉCEMBRE');
  assert.equal(applyCase('MERCREDI', 'Minuscules'), 'mercredi');
  assert.equal(applyCase('mercredi 3 décembre', 'Capitale'), 'Mercredi 3 Décembre');
  assert.equal(applyCase('Mixte', 'Normal'), 'Mixte');
});

test('the system format uses the GNOME clock text for the main time', () => {
  const texts = reclockTexts(echo, { ...DEFAULTS, 'hour-format': 'Systeme' }, '10:45', null);
  assert.equal(texts.time, '10:45');
  assert.equal(texts.secondary, '');
});

test('the secondary line shows its label and the time in its zone', () => {
  const texts = reclockTexts(echo, { ...DEFAULTS, 'show-timezone': true }, 'sys', echo);
  assert.equal(texts.secondary, 'NYC  [%H:%M]');
  const noLabel = reclockTexts(echo, { ...DEFAULTS, 'show-timezone': true, 'timezone-label': '' }, 'sys', echo);
  assert.equal(noLabel.secondary, 'America/New_York  [%H:%M]');
});

test('the secondary line with the system format falls back to locale time', () => {
  const system = { ...DEFAULTS, 'show-timezone': true, 'hour-format': 'Systeme' };
  assert.equal(reclockTexts(echo, system, 'sys', echo).secondary, 'NYC  [%R]');
  assert.equal(reclockTexts(echo, { ...system, 'show-seconds': true }, 'sys', echo).secondary, 'NYC  [%X]');
});

test('the date styles map to their patterns, ISO included', () => {
  const plain = { ...DEFAULTS, 'text-case': 'Normal' };
  assert.equal(reclockTexts(echo, { ...plain, 'date-style': 'Court' }, 'sys', null).date, '[%d %b %Y]');
  assert.equal(reclockTexts(echo, { ...plain, 'date-style': 'Long' }, 'sys', null).date, '[%d %B %Y]');
  assert.equal(reclockTexts(echo, { ...plain, 'date-style': 'Numerique' }, 'sys', null).date, '[%d/%m/%Y]');
  assert.equal(reclockTexts(echo, { ...plain, 'date-style': 'ISO' }, 'sys', null).date, '[%Y-%m-%d]');
});

test('visible elements follow their switches; the top bar shows the time alone', () => {
  assert.deepEqual(visibleElements(DEFAULTS, 'desktop'), ['day', 'date', 'time']);
  assert.deepEqual(visibleElements({ ...DEFAULTS, 'show-day': false, 'show-timezone': true }, 'desktop'), ['date', 'time', 'secondary']);
  assert.deepEqual(visibleElements(DEFAULTS, 'topbar'), ['time']);
});

test('an element reads its own options, with the theme font for "Systeme"', () => {
  const style = elementStyle({ ...DEFAULTS, 'time-weight': 'Très gras', 'time-font': 'Systeme', 'time-italic': true }, 'time');
  assert.equal(style.weight, 900);
  assert.equal(style.font, '');
  assert.equal(style.italic, true);
  assert.equal(elementStyle({ ...DEFAULTS, 'day-opacity': 250 }, 'day').opacity, 100);
  assert.equal(fontFamily('  Noto Serif  '), 'Noto Serif');
});

test('the element style carries size, spacing, italic, shadow and font, scaled with the text', () => {
  const style = elementStyle({ ...DEFAULTS, 'date-font': 'DejaVu Sans', 'date-italic': true, 'date-shadow': true, 'date-shadow-blur': 4, 'date-shadow-x': 1, 'date-shadow-y': 3 }, 'date');
  const css = textStyle(style, 2);
  assert.match(css, /font-size: 26px/);
  assert.match(css, /font-style: italic/);
  assert.match(css, /font-family: "DejaVu Sans"/);
  assert.match(css, /text-shadow: 2px 6px 8px rgba\(0, 0, 0, 0\.5\)/);
  assert.doesNotMatch(textStyle(elementStyle(DEFAULTS, 'time'), 1), /text-shadow/);
});

test('the layout: a row or a column, its alignment, gap and margin; the top bar has no margin', () => {
  const column = layoutSettings(DEFAULTS, 'desktop');
  assert.equal(column.row, false);
  assert.equal(column.justify, 'center');
  assert.equal(column.horizontal, 'center');
  assert.equal(marginStyle(column), 'padding: 8px;');

  const row = layoutSettings({ ...DEFAULTS, layout: 'Ligne', 'align-x': 'Droite', 'align-y': 'Haut' }, 'desktop');
  assert.equal(row.row, true);
  assert.equal(row.justify, 'end');
  assert.equal(row.vertical, 'start');

  const bar = layoutSettings({ ...DEFAULTS, fit: false }, 'topbar');
  assert.equal(bar.padding, 0);
  assert.equal(bar.fit, true);
});

test('the fixed part of the size is the margin plus the gaps along the row', () => {
  assert.deepEqual(fixedSize(layoutSettings({ ...DEFAULTS, layout: 'Ligne', gap: 6, padding: 10 }, 'desktop')), { width: 32, height: 20 });
  assert.deepEqual(fixedSize(layoutSettings({ ...DEFAULTS, gap: 6, padding: 10 }, 'desktop')), { width: 20, height: 32 });
  const own = { ...DEFAULTS, 'gap-custom': true, 'date-gap': 10, 'time-gap': -30 };
  assert.deepEqual(fixedSize(layoutSettings(own, 'desktop')), { width: 16, height: -4 });
});

test('each element can have its own space before it, and the first one shown has none', () => {
  const own = { ...DEFAULTS, 'gap-custom': true, 'date-gap': 10, 'time-gap': -30, 'secondary-gap': 5, 'show-timezone': true };
  assert.deepEqual(layoutSettings(own, 'desktop').gaps, [0, 10, -30, 5]);
  assert.deepEqual(layoutSettings({ ...own, 'show-day': false }, 'desktop').gaps, [0, -30, 5]);
  assert.deepEqual(layoutSettings({ ...own, 'gap-custom': false }, 'desktop').gaps, [0, 4, 4, 4]);
  assert.deepEqual(layoutSettings(own, 'topbar').gaps, [0]);
});

test('the elements move by the space before them, and the whole stays aligned', () => {
  // In a room of 200, a stack of 100 is centred from 50 to 150; 20 more pixels start it at 40.
  assert.deepEqual(gapShifts([0, 20], 'center', 100, 200), [-10, 10]);
  assert.deepEqual(gapShifts([0, 20], 'start', 100, 200), [0, 20]);
  assert.deepEqual(gapShifts([0, 20], 'end', 100, 200), [-20, 0]);
  assert.deepEqual(gapShifts([0, -20, 10], 'center', 100, 200), [5, -15, -5]);
  // Too long without its negative space, it starts at the beginning of the room, and fills it exactly with it.
  assert.deepEqual(gapShifts([0, -40], 'center', 240, 200), [0, -40]);
  assert.deepEqual(gapShifts([0, -80], 'center', 240, 200), [20, -60]);
});

test('the fit scales the text to the allocated size, within its limits', () => {
  const fixed = { width: 16, height: 16 };
  // Content 200 x 100 at scale 1, into 216 x 116: the content fits exactly at scale 1.
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 216, height: 116 }, 1, fixed), 1);
  // Twice the room in each direction doubles the text.
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 416, height: 216 }, 1, fixed), 2);
  // The smaller direction wins.
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 416, height: 116 }, 1, fixed), 1);
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 100000, height: 100000 }, 1, fixed), SCALE_MAX);
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 17, height: 17 }, 1, fixed), SCALE_MIN);
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 16, height: 16 }, 1, fixed), null);
});

test('the fit is independent of the current scale', () => {
  // At scale 2 the content is 400 x 200; the same room gives the same answer as at scale 1.
  const fixed = { width: 16, height: 16 };
  assert.equal(fitScale({ width: 416, height: 216 }, { width: 216, height: 116 }, 2, fixed), 1);
});
