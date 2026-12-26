import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chosenInfos, clockCompact, neededInfos } from '../dist/app/infos/chosen.js';
import { FACES } from './support/faces.mjs';
import { INFO_KINDS, batteryReading, dateReading, emptyReading, eventReading, useReading, weatherReading } from '../dist/app/infos/readings.js';

const { configuration } = JSON.parse(readFileSync(new URL('../widget.json', import.meta.url), 'utf8'));
const now = new Date(2026, 11, 24, 10, 0);
const later = (minutes) => new Date(now.getTime() + minutes * 60_000);

test('each option of a place is offered for the faces that have it, with every information', () => {
  for (const name of ['top', 'left', 'right', 'bottom']) {
    const { when, choices } = configuration.find(({ key }) => key === `info-${name}`);
    assert.deepEqual([...when.face].sort(), Object.keys(FACES).filter((face) => FACES[face].slots[name]).sort(), name);
    for (const kind of INFO_KINDS) assert.ok(choices.includes(kind), `${name} ${kind}`);
  }
});

test('a small dial stays inside the face, away from the ones beside it', () => {
  for (const [face, { slots }] of Object.entries(FACES)) for (const [name, { middle, radius }] of Object.entries(slots)) {
    assert.ok(Math.hypot(...middle) + radius < 0.8, `${face} ${name}`);
    for (const [other, slot] of Object.entries(slots)) if (other !== name)
      assert.ok(Math.hypot(middle[0] - slot.middle[0], middle[1] - slot.middle[1]) >= radius + slot.radius, `${face} ${name} ${other}`);
  }
});

test('only what shows is followed', () => {
  const needed = (config, ...rest) => neededInfos(config, FACES[config.face].slots, ...rest);
  const config = { face: 'pilot', 'info-top': 'cpu', 'info-left': 'cpu', 'info-right': 'none', 'info-bottom': 'weather' };
  assert.deepEqual(needed(config, 'desktop', null), ['cpu', 'weather']);
  assert.deepEqual(needed({ ...config, face: 'arcs' }, 'desktop', null), ['weather']);
  assert.deepEqual(needed(config, 'topbar', 'line'), []);
  assert.deepEqual(needed(config, 'dock', 'square'), []);
  assert.deepEqual(needed({ ...config, 'info-dock': 'event' }, 'dock', 'large'), ['event']);
  assert.deepEqual(Object.keys(chosenInfos(config, FACES.pilot.slots, emptyReading)), ['top', 'left', 'bottom']);
});

test('a face can choose what its small dials tell, until the user does', () => {
  const slots = { top: { middle: [0, -0.4], radius: 0.2, info: 'battery' }, bottom: { middle: [0, 0.4], radius: 0.2 } };
  assert.deepEqual(neededInfos({ 'info-top': 'own', 'info-bottom': 'own' }, slots, 'desktop', null), ['battery']);
  assert.deepEqual(neededInfos({ 'info-top': 'cpu', 'info-bottom': 'own' }, slots, 'desktop', null), ['cpu']);
});

test('a battery that runs low is noticed, unless it is charging', () => {
  assert.deepEqual(batteryReading(15.4, false), { glyph: 'battery', text: '15', line: 'Batterie 15 %', level: 0.154, alert: true });
  assert.equal(batteryReading(15, true).alert, false);
  assert.equal(batteryReading(null, false).line, 'Pas de batterie');
  assert.equal(useReading('memory', 0.95).alert, true);
  assert.equal(useReading('cpu', 0.123).line, 'Processeur 12 %');
});

test('the weather has the glyph of its icon, and never says « -0 »', () => {
  const at = (icon, temperature = 3.6) => weatherReading({ icon, temperature, condition: 'Ciel' });
  assert.deepEqual(['weather-clear', 'weather-clear-night-symbolic', 'weather-few-clouds', 'weather-showers-scattered', 'weather-overcast', undefined].map((icon) => at(icon).glyph),
    ['sun', 'moon', 'fair', 'rain', 'cloud', 'cloud']);
  assert.equal(at('weather-clear', -0.3).text, '0°');
  assert.equal(at('weather-clear', -4.6).line, '-5° Ciel');
  assert.equal(weatherReading(null).line, 'Pas de météo');
});

test('an event tells its time, then the minutes left in its last hour', () => {
  assert.deepEqual(eventReading({ title: 'Point', start: later(90) }, now), { glyph: 'calendar', text: '11:30', line: '11:30 Point' });
  const soon = eventReading({ title: 'Point', start: later(15) }, now);
  assert.deepEqual([soon.text, soon.level, soon.alert], ['15′', 0.25, false]);
  assert.equal(eventReading({ title: 'Point', start: later(4) }, now).alert, true);
  assert.equal(eventReading({ title: 'Point', start: later(-2) }, now).text, '09:58');
  assert.equal(eventReading(null, now).line, 'Aucun rendez-vous');
});

test('the Dock shows the time beside the dial in the large format only', () => {
  const read = () => dateReading(now);
  const large = clockCompact({ color: '#fff' }, now, null, read, true);
  assert.deepEqual([large.title, large.detail], ['10:00', 'jeu. 24 déc.']);
  const square = clockCompact({ color: '#fff' }, now, null, read, false);
  assert.equal(square.title, undefined);
  assert.match(square.name, /10:00 — jeudi 24 décembre/);
});
