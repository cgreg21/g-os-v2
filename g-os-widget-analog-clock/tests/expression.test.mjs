import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseExpression, parseText } from '../dist/watchface/models/expression.js';

const names = new Map([['i', 'number'], ['tiny', 'number'], ['day.short', 'text'], ['ink', 'color']]);
const functions = {
  max: { takes: ['number', 'number'], many: true, gives: 'number', call: (_values, ...given) => Math.max(...given) },
  two: { takes: ['number'], gives: 'text', call: (_values, value) => String(value).padStart(2, '0') },
};
const values = { i: 7, tiny: 0, 'day.short': 'lun.', ink: { red: 0, green: 0, blue: 0, alpha: 1 } };
const read = (source) => parseExpression(source, names, functions).read(values);

test('the operations have the usual order', () => {
  const results = { '1 + 2 * 3': 7, '(1 + 2) * 3': 9, '10 - 4 - 3': 3, '12 / 4 / 3': 1, '-i + 1': -6, '- -2': 2, '.5 * 4': 2, 'i % 5 == 2 && !tiny': 1, '1 > 2 || 2 >= 2': 1,
    '1 + 1 == 2': 1, 'tiny ? 1 : i > 6 ? 2 : 3': 2, 'max(1, i, 3)': 7, '-30 % 360': 330, "day.short == 'lun.'": 1 };
  for (const [source, result] of Object.entries(results)) assert.equal(read(source), result, source);
});

test('what is wrong is told when the face is read, not when it is drawn', () => {
  const wrong = { '': 'manque une valeur', '1 +': 'manque une valeur', '(1': '« ) » est attendu', '1 2': 'pas sa place', 'j + 1': '« j » n’existe pas', 'max': 'sans parenthèses',
    'max(1)': 'attend 2 valeurs ou plus', 'two(1, 2)': 'attend 1 valeur', 'ink + 1': 'pas une couleur', 'tiny ? 1 : ink': 'pas une couleur', '1 = 1': 'n’est pas compris', '#fff': 'n’est pas une couleur',
    'eval(1)': 'n’existe pas', 'constructor': 'n’existe pas', '__proto__': 'n’existe pas', 'toString()': 'n’existe pas', 'i.constructor': 'n’existe pas', "'a' + 'b'": 'pas un texte' };
  for (const [source, message] of Object.entries(wrong)) assert.throws(() => read(source), (error) => error.message.includes(message), source);
  assert.throws(() => read('('.repeat(500)), /400 caractères/);
});

test('a text has expressions in braces', () => {
  const written = (source) => parseText(source, names, functions)(values);
  assert.equal(written('{day.short} {two(i)} h, {0.1 + 0.2}'), 'lun. 07 h, 0.3');
  assert.equal(written(''), '');
  for (const source of ['{i', 'i}', '{ink}', '{}']) assert.throws(() => written(source), Error, source);
});
