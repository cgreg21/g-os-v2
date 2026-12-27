import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareBar } from '../dist/panel/models/bar-room.js';
import { foldableIds, foldByPlace, placeByArrow, wholeLayout } from '../dist/panel/models/panel-fold.js';

const WIDTHS = {
  launcher: 47, application: 111, 'global-menu': 299, brightness: 47, scale: 47, workspaces: 74, clock: 134, notifications: 47,
  'widget-a': 72, 'widget-b': 138, wifi: 47, bluetooth: 47, sound: 47, battery: 49, session: 47,
};
const MENUS = [60, 59, 60, 60, 60];
const content = (room, more = {}) => {
  const widths = { ...WIDTHS, ...more.widths };
  return {
    room, spacing: 0, arrowWidth: 47, moreWidth: 34, folded: true, chosen: new Set(['brightness', 'scale', 'workspaces']), menus: MENUS,
    items: Object.entries(widths).map(([id, width]) => ({ id, width })), ...more,
  };
};
/** Width of what is shown, as the bar lays it out. */
function used(input, room) {
  const shown = input.items.filter(({ id }) => !room.crowded.includes(id) && !(input.folded && input.chosen.has(id)));
  const menus = room.menus === null ? null : input.menus.slice(0, room.menus).reduce((sum, width) => sum + width + input.spacing, input.moreWidth);
  return shown.reduce((sum, { id, width }) => sum + input.spacing + (id === 'application' ? room.title ?? width : id === 'global-menu' ? menus ?? width : width),
    room.arrow ? input.arrowWidth : 0);
}

test('a bar with room for everything changes nothing', () => {
  for (const folded of [true, false])
    assert.deepEqual(shareBar(content(1400, { folded })), { crowded: [], folding: [], title: null, menus: null, arrow: true });
  assert.equal(shareBar(content(1400, { chosen: new Set() })).arrow, false);
  assert.equal(shareBar(content(1400, { chosen: new Set(), keepArrow: true })).arrow, true);
});

test('what is shown always fits, whatever the width, the spacing and the state of the arrow', () => {
  for (const folded of [true, false]) for (const spacing of [0, 6]) for (const chosen of [new Set(), new Set(['brightness', 'scale', 'workspaces'])]) {
    for (let room = 260; room < 1700; room += 7) {
      const input = content(room, { folded, spacing, chosen });
      const shared = shareBar(input);
      assert.ok(used(input, shared) <= room, `${room} ${folded} ${spacing}: ${used(input, shared)} ${JSON.stringify(shared)}`);
      assert.ok(!shared.crowded.includes('launcher'));
    }
  }
});

test('an empty item takes its space, and does not ask for the arrow', () => {
  const widths = { keyboard: 0, accessibility: 0 };
  const chosen = new Set(['keyboard']);
  assert.equal(shareBar(content(1500, { widths, chosen })).arrow, false);
  const input = content(900, { widths, chosen, spacing: 8 });
  assert.ok(used(input, shareBar(input)) <= 900);
});

test('the menus give way first, then the title, then the least useful items', () => {
  const some = shareBar(content(1080));
  assert.deepEqual([some.crowded, some.title], [[], null]);
  assert.ok(some.menus > 0 && some.menus < MENUS.length);
  const less = shareBar(content(860));
  assert.deepEqual([less.crowded, less.menus], [[], 0]);
  assert.ok(less.title >= 72 && less.title < 111);
  const tight = shareBar(content(640));
  assert.ok(tight.crowded.includes('application') && tight.crowded.some((id) => id.startsWith('widget-')));
  for (const id of ['clock', 'battery', 'wifi', 'global-menu']) assert.ok(!tight.crowded.includes(id), id);
});

test('folded and unfolded, a narrow bar shows every icon once', () => {
  for (const room of [570, 700, 770, 930]) {
    const [folded, unfolded] = [true, false].map((value) => shareBar(content(room, { folded: value })));
    assert.deepEqual(folded.folding, unfolded.folding);
    for (const id of Object.keys(WIDTHS).filter((id) => !['application', 'global-menu'].includes(id))) {
      const first = !folded.crowded.includes(id) && !['brightness', 'scale', 'workspaces'].includes(id);
      assert.ok(first || !unfolded.crowded.includes(id), `${room} ${id}`);
    }
  }
});

test('a width that changes a little does not make an item come and go', () => {
  const full = Object.entries(WIDTHS).filter(([id]) => !['application', 'global-menu', 'brightness', 'scale', 'workspaces'].includes(id))
    .reduce((sum, [, width]) => sum + width, 47 + 34);
  const wide = content(full, { widths: { 'widget-b': 140 } });
  const first = shareBar(wide);
  assert.ok(first.crowded.includes('widget-b'));
  assert.ok(shareBar(content(full), first).crowded.includes('widget-b'));
  assert.ok(!shareBar(content(full)).crowded.includes('widget-b'));
  assert.ok(!shareBar(content(full + 12), first).crowded.includes('widget-b'));
});

test('the arrow folds what comes before it in its zone', () => {
  const layout = ['left:launcher', 'right:brightness', 'right:clock', 'right:collapse', 'right:wifi'];
  assert.deepEqual(foldableIds(layout), ['brightness', 'clock']);
  assert.deepEqual(foldableIds(wholeLayout([])), []);
  assert.deepEqual(placeByArrow(layout, ['wifi'], true), ['left:launcher', 'right:brightness', 'right:clock', 'right:wifi', 'right:collapse']);
  assert.deepEqual(placeByArrow(layout, ['brightness'], false), ['left:launcher', 'right:clock', 'right:collapse', 'right:brightness', 'right:wifi']);
  assert.deepEqual(foldableIds(placeByArrow(layout, ['launcher'], true)), ['brightness', 'clock', 'launcher']);
});

test('the items ticked in the former list are the ones folded, and no other', () => {
  const layout = ['left:launcher', 'right:clock', 'right:search', 'right:collapse', 'right:wifi', 'right:scale', 'right:session'];
  const now = foldByPlace(layout, ['scale', 'tray-app']);
  assert.deepEqual(now, ['left:launcher', 'right:scale', 'right:tray-app', 'right:collapse', 'right:clock', 'right:search', 'right:wifi', 'right:session']);
  assert.deepEqual(foldableIds(foldByPlace(layout, [])), []);
});
