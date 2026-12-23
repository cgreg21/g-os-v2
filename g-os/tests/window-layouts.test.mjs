import assert from 'node:assert/strict';
import test from 'node:test';
import {
  autoText, fromFraction, layoutName, layoutPicture, layoutsFor, matchWindows, readLayouts, seenWindows, startupLayouts,
  toFraction, toggleAuto, toggleStartup, turnWorkspace, withLayout,
} from '../src/tiling/models/window-layouts.ts';

const frame = (x, y, width, height) => ({ x, y, width, height });
const place = (app, options = {}) => ({ app, title: '', screen: 0, maximized: false, zone: null, frame: frame(0, 0, 0.5, 1), ...options });
const layout = (name, windows = [place('a')], screens = ['DP-1']) => ({ name, auto: [], startup: false, workspace: 0, screens, windows });

test('layouts are read back, and those that are damaged are left out', () => {
  const good = layout('Travail', [place('a', { zone: frame(0, 0, 3, 2) })]);
  const bad = [layout('vide', []), layout('écran', [place('a', { screen: 1 })]), layout('zone', [place('a', { zone: frame(0, 0, 0, 2) })]), null, 4];
  assert.deepEqual(readLayouts(JSON.stringify([good, ...bad])), [good]);
  assert.deepEqual(readLayouts('nope'), []);
  assert.deepEqual(readLayouts('{}'), []);
});

test('saving under the same name replaces the layout where it is', () => {
  const [a, b, c] = [layout('Travail'), layout('Dev'), layout('travail', [place('b')])];
  assert.deepEqual(withLayout([a, b], c), [c, b]);
  assert.deepEqual(withLayout([a], b), [a, b]);
  const auto = [{ id: 'x', name: 'X' }];
  assert.deepEqual(withLayout([{ ...a, auto }], c), [{ ...c, auto }], 'and still opens with the same screens');
});

test('a layout opens with the screens it was given, in any order, and only one does', () => {
  const [laptop, dell] = [{ id: 'l', name: 'écran intégré', index: 0 }, { id: 'd', name: 'Dell 27"', index: 1 }];
  const layouts = [layout('Bureau'), layout('Portable')];
  const first = toggleAuto(layouts, layouts[0], [laptop, dell]);
  assert.deepEqual(layoutsFor(first, [dell, laptop]), [first[0]]);
  assert.deepEqual(layoutsFor(first, [laptop]), []);
  assert.equal(autoText(first[0]), 'Automatique : écran intégré + Dell 27"');
  const moved = toggleAuto(first, first[1], [laptop, dell]);
  assert.deepEqual(moved.map(({ auto }) => auto.length), [0, 2]);
  assert.deepEqual(toggleAuto(moved, moved[1], [dell, laptop]).map(({ auto }) => auto.length), [0, 0]);
  assert.deepEqual(layoutsFor(layouts, []), []);
});

test('the session starts with the layout of its screens, or else with one for any screen', () => {
  const [laptop, dell] = [{ id: 'l', name: 'écran intégré' }, { id: 'd', name: 'Dell' }];
  const layouts = [{ ...layout('Bureau'), auto: [laptop, dell] }, layout('Portable'), layout('Autre')];
  const opened = (list, screens) => startupLayouts(list, screens).map(({ name }) => name);
  assert.deepEqual(opened(layouts, [laptop]), []);
  const desk = toggleStartup(layouts, layouts[0]);
  assert.deepEqual(opened(desk, [dell, laptop]), ['Bureau']);
  assert.deepEqual(opened(desk, [laptop]), [], 'made for other screens');
  const both = toggleStartup(desk, desk[1]);
  assert.deepEqual(opened(both, [dell, laptop]), ['Bureau']);
  assert.deepEqual(opened(both, [laptop]), ['Portable']);
  const moved = toggleStartup(both, both[2]);
  assert.deepEqual(moved.map(({ startup }) => startup), [true, false, true], 'one for the same screens');
  assert.deepEqual(moved.map((layout) => autoText(layout)), ['Au démarrage et avec : écran intégré + Dell', 'Ouverte à la demande', 'Au démarrage']);
  assert.equal(toggleStartup(moved, moved[2])[2].startup, false);
});

test('each workspace can have its layout, opened together', () => {
  const laptop = { id: 'l', name: 'écran intégré' };
  const layouts = [layout('Mail'), { ...layout('Dev'), startup: true, workspace: 1 }];
  const second = turnWorkspace(layouts, layouts[0]);
  assert.equal(second[0].workspace, 1, 'opened by hand, it can share a workspace');
  const started = toggleStartup(layouts, layouts[0]);
  const turned = turnWorkspace(started, started[0]);
  assert.deepEqual(turned.map(({ workspace, startup }) => [workspace, startup]), [[2, true], [1, true]], 'the first one is taken');
  assert.deepEqual(startupLayouts(turned, [laptop]).map(({ name }) => name), ['Dev', 'Mail']);
  assert.deepEqual(turned.map((layout) => autoText(layout)), ['Espace 2 · Au démarrage', 'Espace 1 · Au démarrage']);
  const mail = toggleAuto(turned, turned[0], [laptop]);
  assert.equal(layoutsFor(toggleAuto(mail, mail[1], [laptop]), [laptop]).length, 2, 'the same screens, on two workspaces');
  assert.equal(withLayout(turned, layout('mail'))[0].workspace, 2, 'saved again, it stays on its workspace');
});

test('a layout saved before the screens is opened by hand', () => {
  const { auto, startup, workspace, ...old } = layout('Ancienne');
  assert.deepEqual(readLayouts(JSON.stringify([old])), [layout('Ancienne')]);
});

test('a layout without a name takes the one of its applications', () => {
  assert.equal(layoutName('  Mon   travail ', ['Firefox']), 'Mon travail');
  assert.equal(layoutName('', ['Firefox', 'Firefox']), 'Firefox');
  assert.equal(layoutName('', ['Firefox', 'Terminal', 'Fichiers']), 'Firefox, Terminal et Fichiers');
  assert.equal(layoutName('', ['A', 'B', 'C', 'D']), 'A, B et 2 autres');
  assert.equal(layoutName('', []), '');
});

test('a window hidden by the others, together or alone, is not seen', () => {
  const names = (windows) => seenWindows(windows).map(({ name }) => name);
  const under = { name: 'under', frame: frame(0, 0, 100, 100) };
  const [left, right] = [{ name: 'left', frame: frame(0, 0, 50, 100) }, { name: 'right', frame: frame(50, 0, 50, 100) }];
  assert.deepEqual(names([under, left, right]), ['left', 'right']);
  assert.deepEqual(names([under, left]), ['under', 'left']);
  assert.deepEqual(names([left, right, under]), ['under']);
});

test('open windows take their places, by title first', () => {
  const wanted = [place('term', { title: 'logs' }), place('term', { title: 'code' }), place('web'), place('mail')];
  const open = [{ app: 'term', title: 'code' }, { app: 'web', title: 'x' }, { app: 'term', title: 'other' }, { app: 'web', title: 'y' }];
  assert.deepEqual(matchWindows(wanted, open), [open[2], open[0], open[1], null]);
});

test('a place follows the free area of the screen', () => {
  const area = frame(100, 50, 1000, 500);
  const saved = toFraction(frame(350, 175, 500, 250), area);
  assert.deepEqual(saved, frame(0.25, 0.25, 0.5, 0.5));
  assert.deepEqual(fromFraction(saved, frame(0, 0, 2000, 1000)), frame(500, 250, 1000, 500));
});

test('the picture shares its width between the screens and keeps the windows inside', () => {
  const two = layout('Deux', [place('a', { maximized: true }), place('b', { screen: 1, frame: frame(0.5, 0.5, 1, 1) })], ['A', 'B']);
  const picture = layoutPicture(two, 206, 100);
  assert.deepEqual(picture.screens, [frame(0, 0, 100, 100), frame(106, 0, 100, 100)]);
  assert.deepEqual(picture.windows, [frame(1, 1, 98, 98), frame(157, 51, 48, 48)]);
});
