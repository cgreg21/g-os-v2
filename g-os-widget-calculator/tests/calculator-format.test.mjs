import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shownResult, topbarResult } from '../dist/app/calculator-format.js';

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
