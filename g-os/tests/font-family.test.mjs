import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fontFamilyCss } from '../dist/common/services/font-family.js';

test('an empty family leaves the theme font: no declaration', () => {
  assert.equal(fontFamilyCss(''), '');
  assert.equal(fontFamilyCss(undefined), '');
  assert.equal(fontFamilyCss(42), '');
});

test('a family becomes a quoted font-family declaration', () => {
  assert.equal(fontFamilyCss('Cantarell'), 'font-family: "Cantarell";');
  assert.equal(fontFamilyCss('  JetBrains Mono  '), 'font-family: "JetBrains Mono";');
});

test('quotes and backslashes cannot leave the CSS string', () => {
  assert.equal(fontFamilyCss('Evil"; color: red'), 'font-family: "Evil; color: red";');
  assert.equal(fontFamilyCss('Back\\slash'), 'font-family: "Backslash";');
});
