import assert from 'node:assert/strict';
import test from 'node:test';
import { FOLDER_VIEW_OPTIONS, FOLDER_VIEWS, folderViewOptions, isBareView, resolveView, storedView } from '../src/common/models/folder-views.ts';
import { groupByDate, shortDate } from '../src/dock/models/file-dates.ts';
import { coverFlowWidth, coverPlace, coverSize, seenFrom, SIDE_COVERS } from '../src/dock/models/cover-flow.ts';
import { arcLayout, fanReach, fanRows, largestArc } from '../src/dock/models/folder-spread.ts';

const files = { apps: false, items: 5, images: 2, side: false, limit: 8 };

test('the stored views keep their place: a pile is 0 and a grid 1', () => {
  assert.deepEqual(FOLDER_VIEWS.map(({ key }) => key), ['pile', 'grille', 'liste', 'galerie', 'date', 'eventail', 'arc', 'automatique', 'coverflow']);
  assert.deepEqual([0, 8, 9, -1, 1.5, '1', undefined].map(storedView), [0, 8, -1, -1, -1, -1, -1]);
});

test('every option of a view has a default in its range', () => {
  for (const { key } of FOLDER_VIEWS) {
    const options = Object.entries(FOLDER_VIEW_OPTIONS[key]);
    assert.ok(options.length > 0, key);
    for (const [name, { default: value, min, max }] of options) assert.ok(min <= value && value <= max, `${key} ${name}`);
  }
});

test('the options of a folder go over the defaults, and a value out of range is ignored', () => {
  const settings = { get_value: () => ({ deep_unpack: () => ({ liste: { width: 500, 'icon-size': 900 }, 'folder:x:liste': { width: 300 } }) }) };
  assert.equal(folderViewOptions(settings, 'liste').width, 500);
  assert.equal(folderViewOptions(settings, 'liste', 'folder:x').width, 300);
  assert.equal(folderViewOptions(settings, 'liste')['icon-size'], 24);
});

test('a view that makes no sense for a content gives the closest one', () => {
  assert.equal(resolveView('automatique', files), 'pile');
  assert.equal(resolveView('automatique', { ...files, items: 9 }), 'grille');
  assert.equal(resolveView('date', files), 'date');
  assert.equal(resolveView('date', { ...files, apps: true }), 'grille');
  assert.equal(resolveView('coverflow', files), 'coverflow');
  assert.equal(resolveView('coverflow', { ...files, images: 0 }), 'galerie');
  assert.equal(resolveView('coverflow', { ...files, apps: true }), 'grille');
  for (const view of ['eventail', 'arc']) {
    assert.equal(resolveView(view, files), view);
    assert.equal(resolveView(view, { ...files, side: true }), 'pile');
    assert.equal(resolveView(view, { ...files, items: 0 }), 'pile');
  }
  assert.deepEqual(FOLDER_VIEWS.filter(({ key }) => isBareView(key)).map(({ key }) => key), ['pile', 'eventail', 'arc']);
});

test('files are grouped by the days of the calendar', () => {
  const now = new Date(2026, 11, 27, 0, 30);
  const at = (...date) => ({ modified: new Date(...date).getTime() / 1000 });
  const [today, night, week, month, old] = [at(2026, 11, 27, 0, 10), at(2026, 11, 26, 23, 50), at(2026, 11, 21), at(2026, 11, 1), at(2025, 5, 1)];
  const groups = groupByDate([today, night, week, month, old, {}], now);
  assert.deepEqual(groups.map(({ title, files }) => [title, files.length]),
    [['Aujourd’hui', 1], ['Hier', 1], ['7 derniers jours', 1], ['30 derniers jours', 1], ['Plus ancien', 2]]);
  assert.deepEqual(groupByDate([night], now).map(({ title }) => title), ['Hier']);
});

test('a date is short: the hour today, the year only when it is another one', () => {
  const now = new Date(2026, 11, 27, 12);
  const read = (...date) => shortDate(new Date(...date).getTime() / 1000, now);
  assert.equal(read(2026, 11, 27, 9, 5), '09:05');
  assert.equal(read(2026, 11, 26, 9, 5), 'Hier');
  assert.equal(read(2026, 2, 4), '4 mars');
  assert.equal(read(2025, 2, 4), '04/03/2025');
  assert.equal(shortDate(undefined, now), '');
});

test('a fan starts straight over the Dock and goes further and further', () => {
  const rows = fanRows(5, 400, 50);
  assert.deepEqual(rows.at(-1), { shift: 0, angle: 0 });
  assert.equal(rows[0].shift, fanReach(400, 50));
  for (let index = 1; index < rows.length; index++) assert.ok(rows[index - 1].shift > rows[index].shift);
  assert.ok(fanRows(5, 400, 0).every(({ shift, angle }) => shift === 0 && angle === 0));
  assert.deepEqual(fanRows(1, 48, 100), [{ shift: 0, angle: 0 }]);
});

const wide = { left: 900, right: 900, up: 900 };
const gaps = ({ places }) => places.slice(1).map((place, index) => Math.hypot(place.x - places[index].x, place.y - places[index].y));

test('an arc is even, and centred on the icon of the Dock', () => {
  for (const count of [1, 2, 5, 8, 12]) {
    const arc = arcLayout(count, 68, 10, wide);
    assert.equal(arc.places.length, count);
    for (const gap of gaps(arc)) assert.ok(gap >= 68 + 10 - 2, `${count} : ${gap}`);
    assert.ok(Math.abs(arc.centre - arc.width / 2) < 1);
    for (const { x, y } of arc.places) assert.ok(x >= 33 && x <= arc.width - 33 && y >= 33 && y <= arc.height - 33);
  }
});

test('close to an edge an arc stays on the screen', () => {
  for (const room of [{ ...wide, left: 60 }, { ...wide, right: 60 }]) {
    const arc = arcLayout(6, 68, 10, room);
    assert.ok(arc.centre <= room.left + 1 && arc.width - arc.centre <= room.right + 1);
    for (const gap of gaps(arc)) assert.ok(gap >= 76);
  }
});

test('an arc with no room for every item is null, or cut', () => {
  const room = { ...wide, up: 300 };
  assert.equal(arcLayout(40, 68, 10, room), null);
  const { places } = largestArc(40, 68, 10, room);
  assert.ok(places.length > 3 && arcLayout(places.length + 1, 68, 10, room) === null);
  assert.equal(largestArc(3, 68, 10, { ...wide, up: 50 }), null);
});

test('the pictures of a cover flow face the one in the middle, the same on both sides', () => {
  assert.deepEqual(coverPlace(0, 260), { x: 0, angle: 0, scale: 1, opacity: 255 });
  for (let steps = 1; steps <= SIDE_COVERS + 3; steps++) {
    const [before, after] = [coverPlace(-steps, 260), coverPlace(steps, 260)];
    assert.equal(before.x, -after.x);
    assert.equal(before.angle, -after.angle);
    assert.equal(before.opacity, after.opacity);
    assert.equal(after.opacity > 0, steps <= SIDE_COVERS);
    if (steps <= SIDE_COVERS) assert.ok(after.x > coverPlace(steps - 1, 260).x && after.x < coverFlowWidth(260) / 2);
  }
});

test('a picture keeps its shape, as high as the view unless it is very wide', () => {
  assert.deepEqual(coverSize(400, 800, 260), { width: 130, height: 260 });
  assert.deepEqual(coverSize(1500, 1000, 260), { width: 390, height: 260 });
  assert.deepEqual(coverSize(4000, 1000, 260), { width: 390, height: 98 });
  assert.deepEqual(coverSize(0, 0, 260), { width: 260, height: 260 });
});

test('the eye is over the middle: what is there stays, and what comes closer grows around it', () => {
  const matrix = seenFrom(500, 150, 800);
  const see = (x, y, z) => {
    const [px, py, , pw] = [0, 1, 2, 3].map((column) => x * matrix[column] + y * matrix[4 + column] + z * matrix[8 + column] + matrix[12 + column]);
    return [px / pw, py / pw].map(Math.round);
  };
  assert.deepEqual(see(500, 150, 200), [500, 150]);
  assert.deepEqual(see(700, 50, 0), [700, 50]);
  assert.deepEqual(see(700, 50, 400), [900, -50]);
  assert.deepEqual(see(700, 150, -800), [600, 150]);
});
