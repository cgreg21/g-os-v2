import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { formGroups, hasEffect } from '../dist/prefs/models/widget-form.js';
import { instanceChanges } from '../dist/prefs/models/instance-changes.js';
import { WIDGET_APPEARANCE_FIELDS, widgetConfiguration } from '../dist/widget-system/models/instances.js';

const root = resolve(import.meta.dirname, '..');
const field = (key, type, more = {}) => ({ key, title: key, type, ...more });
const outline = (groups) => groups.map(({ title, items }) => [title, items.map((item) => [item.title, item.options.map(({ key }) => key)])]);

test('fields without layout: colours and fonts in the appearance, the rest in the content, in their order', () => {
  const fields = [field('a', 'switch'), field('tint', 'color'), field('b', 'number'), field('face', 'font')];
  assert.deepEqual(outline(formGroups(fields, 'content')), [['', [['a', []], ['b', []]]]]);
  assert.deepEqual(outline(formGroups(fields, 'appearance')), [['', [['tint', []], ['face', []]]]]);
});

test('the options of a switch are folded under it, and a block gathers its fields', () => {
  const fields = [field('on', 'switch', { group: 'G' }), field('format', 'select', { when: { on: true } }),
    field('size', 'number', { section: 'appearance', block: 'Texte', when: { on: true } }), field('tint', 'color', { block: 'Texte' })];
  assert.deepEqual(outline(formGroups(fields, 'content')), [['G', [['on', ['format']]]]]);
  assert.deepEqual(outline(formGroups(fields, 'appearance')), [['', [['Texte', ['size', 'tint']]]]]);
});

test('a field has an effect when the ones it depends on have the right value; a wrong condition hides nothing', () => {
  const fields = [field('on', 'switch'), field('shadow', 'switch', { when: { on: true } }), field('blur', 'number', { when: { shadow: true } }),
    field('lost', 'text', { when: { missing: 1 } }), field('loop', 'switch', { when: { pool: true } }), field('pool', 'switch', { when: { loop: true } })];
  const effect = (key, values) => hasEffect(fields, values, fields.find((value) => value.key === key));
  assert.equal(effect('blur', { on: true, shadow: true }), true);
  assert.equal(effect('blur', { on: false, shadow: true }), false);
  assert.equal(effect('lost', {}), true);
  assert.equal(effect('loop', { loop: true, pool: true }), true);
  assert.equal(formGroups(fields, 'content').flatMap(({ items }) => items).some(({ key }) => key === 'lost'), true);
});

test('a field with several conditions waits for all of them', () => {
  const both = field('tint', 'color', { when: { on: true, mode: 'own' } });
  const fields = [field('on', 'switch'), field('mode', 'select'), both];
  assert.equal(hasEffect(fields, { on: true, mode: 'own' }, both), true);
  assert.equal(hasEffect(fields, { on: true, mode: 'auto' }, both), false);
  assert.equal(hasEffect(fields, { on: false, mode: 'own' }, both), false);
});

test('a condition can accept several values', () => {
  const info = field('info', 'select', { when: { face: ['pilot', 'diver'] } });
  const fields = [field('face', 'select'), info];
  assert.deepEqual(['pilot', 'diver', 'moon'].map((face) => hasEffect(fields, { face }, info)), [true, true, false]);
});

test('every field of every bundled widget has exactly one place, and its condition names a value that exists', () => {
  const local = JSON.parse(readFileSync(resolve(root, 'widgets.lock.json'), 'utf8')).widgets;
  for (const id of Object.keys(local)) {
    const { configuration = [] } = JSON.parse(readFileSync(resolve(root, `../g-os-widget-${id}/widget.json`), 'utf8'));
    const fields = [...configuration, ...WIDGET_APPEARANCE_FIELDS];
    const placed = ['content', 'appearance'].flatMap((section) => formGroups(fields, section)).flatMap(({ items }) => items)
      .flatMap((item) => [...(item.field ? [item.field.key] : []), ...item.options.map(({ key }) => key)]);
    assert.deepEqual(placed.sort(), fields.map(({ key }) => key).sort(), id);
    for (const { key, when, choices, labels } of fields) {
      assert.equal((labels ?? choices)?.length, choices?.length, `${id} ${key}`);
      for (const [other, condition] of Object.entries(when ?? {})) {
        const required = fields.find((candidate) => candidate.key === other);
        for (const value of [condition].flat())
          assert.ok(required && (required.type === 'switch' ? typeof value === 'boolean' : required.choices.includes(value)), `${id} ${key} : ${other} ${value}`);
      }
    }
    assert.equal(Object.keys(widgetConfiguration(configuration)).length, fields.length);
  }
});

test('a field that waits for a switch to be off leaves its place to the options of this switch', () => {
  const { configuration } = JSON.parse(readFileSync(resolve(root, '../g-os-widget-reclock/widget.json'), 'utf8'));
  const shown = (values) => configuration.filter(({ key }) => /gap$/.test(key))
    .filter((field) => hasEffect(configuration, { ...widgetConfiguration(configuration), ...values }, field)).map(({ key }) => key);
  assert.deepEqual(shown({}), ['gap']);
  assert.deepEqual(shown({ 'gap-custom': true }), ['date-gap', 'time-gap']);
  const layout = formGroups(configuration, 'appearance').find(({ title }) => title === 'Disposition').items;
  assert.deepEqual(layout.find(({ key }) => key === 'gap-custom').options.map(({ key }) => key), ['date-gap', 'time-gap', 'secondary-gap']);
  assert.ok(layout.some(({ key }) => key === 'gap'));
});

test('a top bar widget stays on its screen when its form is saved', () => {
  const instance = { id: 'w', monitor: 'DP-1' };
  const rest = { locked: false, foreground: false, config: {} };
  assert.deepEqual(instanceChanges('topbar', [{ id: 'DP-1' }, { id: 'HDMI-2' }], 0, instance, { column: 1, dockSize: 1 }, rest),
    { monitor: 'DP-1', locked: false, foreground: false, config: {} });
});
