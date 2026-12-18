import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveFrameworkMarkers, usesFrameworkMarkers } from '../dist/widget-system/models/framework-markers.js';

const uriOf = (name) => `file:///ext/gef/${name}.js`;

test('a module that imports the framework by marker is recognised, one that does not is not', () => {
  assert.equal(usesFrameworkMarkers('import {a} from "gef:runtime";'), true);
  assert.equal(usesFrameworkMarkers("import {b} from 'gef:ui';"), true);
  assert.equal(usesFrameworkMarkers('import {c} from "gi://St";'), false);
});

test('each marker becomes the URI of the shared copy, keeping its quotes', () => {
  const source = 'import {a} from "gef:runtime";\nimport {b} from \'gef:ui\';\nexport const x = "gef:other";';
  assert.equal(resolveFrameworkMarkers(source, uriOf),
    'import {a} from "file:///ext/gef/runtime.js";\nimport {b} from \'file:///ext/gef/ui.js\';\nexport const x = "gef:other";');
});

test('a module without markers is returned unchanged', () => {
  const source = 'export const create = () => null;';
  assert.equal(resolveFrameworkMarkers(source, uriOf), source);
});
