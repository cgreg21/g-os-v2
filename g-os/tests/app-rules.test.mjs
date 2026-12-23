import assert from 'node:assert/strict';
import test from 'node:test';
import { isUseful, newRule, readRules, ruleText, wantedNow, withRule } from '../src/common/models/app-rules.ts';

const rule = (app, options = {}) => ({ ...newRule(app), ...options });
const now = (options = {}) => ({ open: new Set(), front: null, fullscreen: new Set(), ...options });

test('the rules are read back, one for each application, without the damaged ones', () => {
  const good = [rule('a', { awake: true }), rule('b', { workspace: 2, volume: 0 })];
  const bad = [rule('', {}), rule('c', { moment: 3 }), rule('d', { workspace: 7 }), rule('e', { volume: 101 }), null, 'x', rule('a', { workspace: 1 })];
  assert.deepEqual(readRules(JSON.stringify([...good, ...bad])), good);
  for (const text of ['oups', '{}', 'null']) assert.deepEqual(readRules(text), []);
});

test('a rule replaces the one of its application, and says what it does', () => {
  const rules = [rule('a'), rule('b')];
  assert.deepEqual(withRule(rules, rule('a', { awake: true })), [rule('a', { awake: true }), rule('b')]);
  assert.equal(withRule(rules, rule('c')).length, 3);
  assert.deepEqual([rule('a'), rule('a', { volume: 0 }), rule('a', { workspace: 1 })].map(isUseful), [false, true, true]);
  assert.equal(ruleText(rule('a', { moment: 2, concentration: true, awake: true, workspace: 2, volume: 40 })),
    'Quand elle est en plein écran : concentration, pas de veille · Espace 2 · Volume 40 %');
  assert.equal(ruleText(rule('a', { volume: 0 })), 'Muette');
});

test('a rule is on at its moment only', () => {
  const rules = [rule('call', { awake: true }), rule('editor', { moment: 1, concentration: true }), rule('game', { moment: 2, concentration: true, awake: true })];
  assert.deepEqual(wantedNow(rules, now()), { concentration: false, awake: false });
  assert.deepEqual(wantedNow(rules, now({ open: new Set(['call', 'editor', 'game']), front: 'call' })), { concentration: false, awake: true });
  assert.deepEqual(wantedNow(rules, now({ front: 'editor' })), { concentration: true, awake: false });
  assert.deepEqual(wantedNow(rules, now({ fullscreen: new Set(['game']) })), { concentration: true, awake: true });
});
