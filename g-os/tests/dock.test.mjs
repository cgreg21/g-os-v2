import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveActiveTransfers } from '../dist/dock/models/transfer-progress.js';
import { isPartialDownloadName } from '../dist/dock/services/smart-stacks.js';

test('the most recent visible transfer of each application wins', () => {
  const first = new Map([['a.desktop', { progress: 0.2, visible: true, revision: 1 }], ['b.desktop', { progress: 0.5, visible: false, revision: 9 }]]);
  const second = new Map([['a.desktop', { progress: 0.7, visible: true, revision: 2 }]]);
  const active = resolveActiveTransfers([first, second]);
  assert.equal(active.get('a.desktop').progress, 0.7);
  assert.equal(active.has('b.desktop'), false);
});

test('partial downloads are recognised', () => {
  assert.ok(isPartialDownloadName('film.mkv.part'));
  assert.ok(isPartialDownloadName('setup.CRDOWNLOAD'));
  assert.equal(isPartialDownloadName('photo.jpg'), false);
});

test('Cover Flow centres the selected window and fans out the others', async () => {
  const { coverflowLayout } = await import('../dist/switcher/models/coverflow.js');
  const cards = coverflowLayout(5, 2, 1000, 600, 200, 150);
  assert.equal(cards[2].offset, 0);
  assert.equal(cards[2].scale, 1);
  assert.ok(cards[1].rotation > 0 && cards[3].rotation < 0);
});
