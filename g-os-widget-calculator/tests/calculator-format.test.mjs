import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculationError, shownResult, topbarResult, withCalculation } from '../dist/app/calculator-format.js';

test('the calculation in progress or its error replaces the saved result', () => {
  assert.equal(shownResult('Calcul…', '14'), 'Calcul…');
  assert.equal(shownResult('Division par zéro', '14'), 'Division par zéro');
  assert.equal(shownResult(null, '14'), '14');
});

test('an empty result shows 0, in the top bar too', () => {
  assert.equal(shownResult(null, undefined), '0');
  assert.equal(topbarResult(''), '= 0');
  assert.equal(topbarResult('14'), '= 14');
});

test('the history keeps the last five calculations, each one once', () => {
  const calculation = (n) => ({ expression: `${n}+0`, result: `${n}` });
  const history = [1, 2, 3, 4, 5, 6].reduce((all, n) => withCalculation(all, calculation(n)), []);
  assert.deepEqual(history.map(({ result }) => result), ['6', '5', '4', '3', '2']);
  assert.deepEqual(withCalculation(history, calculation(4)).map(({ result }) => result), ['4', '6', '5', '3', '2']);
});

test('an error is short and without codes', () => {
  assert.equal(calculationError('Error: La division par zéro n’est pas définie\n'), 'La division par zéro n’est pas définie');
  assert.equal(calculationError('Error: ErrorCode.INVALID'), 'Calcul incorrect');
  assert.equal(calculationError(''), 'Calcul incorrect');
});
