import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS, elementStyle, fontFamily, layoutSettings, visibleElements } from '../dist/services/reclock-config.js';
import { adaptedColor, contrast } from '../dist/services/reclock-colors.js';
import { applyCase, reclockTexts, separated, timePattern } from '../dist/services/reclock-texts.js';
import { cssColor, fitScale, fixedSize, parseColor, rootStyle, SCALE_MAX, SCALE_MIN, textStyle } from '../dist/services/reclock-style.js';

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
    assert.ok(parseColor(field.default), `${field.key} default is a colour`);
  }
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

test('a colour with an alpha channel keeps it, and the opacity multiplies it', () => {
  assert.deepEqual(parseColor('#ff453a'), { red: 255, green: 69, blue: 58, alpha: 1 });
  assert.equal(parseColor('#00000080').alpha, 128 / 255);
  assert.equal(cssColor('#ffffff', 50), 'rgba(255, 255, 255, 0.5)');
  assert.equal(cssColor('nope', 100), 'rgba(255, 255, 255, 1)');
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
  assert.equal(rootStyle(column), 'padding: 8px;');

  const row = layoutSettings({ ...DEFAULTS, layout: 'Ligne', 'align-x': 'Droite', 'align-y': 'Haut' }, 'desktop');
  assert.equal(row.row, true);
  assert.equal(row.justify, 'end');
  assert.equal(row.vertical, 'start');

  const bar = layoutSettings({ ...DEFAULTS, fit: false }, 'topbar');
  assert.equal(bar.padding, 0);
  assert.equal(bar.fit, true);
});

test('the fixed part of the size is the margin plus the gaps along the row', () => {
  assert.deepEqual(fixedSize(layoutSettings({ ...DEFAULTS, layout: 'Ligne', gap: 6, padding: 10 }, 'desktop'), 3), { width: 32, height: 20 });
  assert.deepEqual(fixedSize(layoutSettings({ ...DEFAULTS, gap: 6, padding: 10 }, 'desktop'), 3), { width: 20, height: 32 });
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

test('a text that follows the wallpaper can be read on any colour', () => {
  for (const mode of ['Contraste', 'Teintes']) {
    for (const behind of ['#000000', '#ffffff', '#777777', '#808080', '#c88800', '#ff0000', '#00ff00', '#0000ff', '#3a944a', '#1a1012', '#f0e6d8']) {
      const color = adaptedColor(mode, behind);
      assert.ok(parseColor(color), color);
      assert.ok(contrast(color, behind) >= 4, `${mode} ${behind} ${color} ${contrast(color, behind)}`);
    }
  }
});

test('the contrast mode is light on dark and dark on light; a tint keeps the hue, and a grey has none', () => {
  assert.equal(adaptedColor('Contraste', '#201010'), '#f5f5f7');
  assert.equal(adaptedColor('Contraste', '#e8d8d8'), '#1c1c1e');
  const { red, green, blue } = parseColor(adaptedColor('Teintes', '#401010'));
  assert.ok(red > green && green === blue);
  const dark = parseColor(adaptedColor('Teintes', '#a0c8f0'));
  assert.ok(dark.blue > dark.red);
  assert.equal(adaptedColor('Teintes', '#202020'), '#f5f5f7');
});

test('the chosen colours only show in the preferences while they are used', () => {
  for (const id of ['day', 'date', 'time', 'secondary']) {
    assert.equal(manifest.configuration.find((field) => field.key === `${id}-color`).when['adaptive-colors'], 'Choisies');
  }
});
