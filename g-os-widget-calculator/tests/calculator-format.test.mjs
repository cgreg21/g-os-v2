import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculationError, calculatorCompact, shownResult, withCalculation } from '../dist/app/calculator-format.js';

test('the calculation in progress or its error replaces the saved result', () => {
  assert.equal(shownResult('Calcul…', '14'), 'Calcul…');
  assert.equal(shownResult('Division par zéro', '14'), 'Division par zéro');
  assert.equal(shownResult(null, '14'), '14');
});

test('an empty result shows 0', () => {
  assert.equal(shownResult(null, undefined), '0');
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

test('the bar and the Dock show the result once there is a calculation', () => {
  const texts = ({ pictures, title, detail }) => [pictures[0].text, title, detail];
  assert.deepEqual(texts(calculatorCompact('14', '10+4', 'line')), [undefined, '14', '']);
  assert.deepEqual(texts(calculatorCompact('0', undefined, 'line')), [undefined, 'Calculatrice', '']);
  assert.deepEqual(texts(calculatorCompact('14', '10+4', 'large')), [undefined, '14', '10+4']);
  assert.deepEqual(texts(calculatorCompact('0', undefined, 'large')), [undefined, 'Calculatrice', 'Aucun calcul']);
  assert.equal(calculatorCompact('14', '10+4', 'square').pictures[0].text, '14');
  // A long result cannot be read there: the icon stays alone.
  assert.equal(calculatorCompact('3.14159265358979', 'pi', 'square').pictures[0].text, '');
});
