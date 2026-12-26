import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onChange } from '../dist/common/models/on-change.js';

test('builds the first time, then only when what it is made from has changed', () => {
  const built = [];
  const rows = onChange();
  for (const from of [[], [], [{ a: 1 }], [{ a: 1 }], [{ a: 2 }], []]) rows(from, () => built.push(from));
  assert.deepEqual(built, [[], [{ a: 1 }], [{ a: 2 }], []]);
});
