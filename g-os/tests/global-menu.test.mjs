import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceleratorLabel, gtkAccelerator } from '../dist/panel/models/accelerator-label.js';
import { accessibleProperties, mayHoldMenuBar, pickFrame, ROLE } from '../dist/panel/models/accessible-menu.js';
import { composeMenus } from '../dist/panel/models/app-commands.js';
import { hiddenMenubarStyle } from '../dist/panel/models/hidden-menubar.js';
import { entriesSignature, menuLabel, readMenuEntries, readTopMenus } from '../dist/panel/models/menu-entries.js';
import { flatpakScope, pickMenu, sameApplication } from '../dist/panel/models/process-match.js';

const variant = (value, type = typeof value === 'boolean' ? 'b' : 's') => ({
  deep_unpack: () => value, get_type_string: () => type, is_of_type: (wanted) => wanted === type, equal: (other) => other?.deep_unpack() === value,
});
/** A `Gio.MenuModel` made of `{ label, action, target, accel, section, submenu }`. */
const model = (items) => ({
  get_n_items: () => items.length,
  get_item_link: (index, name) => items[index][name] ?? null,
  get_item_attribute_value: (index, name) => (name in items[index] ? variant(items[index][name]) : null),
});
const group = (actions) => ({
  has_action: (name) => name in actions,
  get_action_enabled: (name) => actions[name].enabled !== false,
  get_action_parameter_type: (name) => actions[name].parameter ?? null,
  get_action_state: (name) => actions[name].state ?? null,
});

test('shortcuts are written the way menus show them', () => {
  assert.equal(acceleratorLabel('<Primary><Shift>s'), 'Ctrl+Maj+S');
  assert.equal(acceleratorLabel('<Shift><Alt>F5'), 'Alt+Maj+F5');
  assert.equal(acceleratorLabel('<Primary>period'), 'Ctrl+.');
  assert.equal(acceleratorLabel('<Primary>'), '');
  assert.equal(acceleratorLabel(''), '');
  assert.equal(acceleratorLabel(gtkAccelerator(['Control', '+'])), 'Ctrl++');
  assert.equal(gtkAccelerator(['Control', 'Shift', 'S']), '<Control><Shift>S');
});

test('letters of the keyboard are not part of a label', () => {
  assert.equal(menuLabel(model([{ label: '_Fichier' }]), 0), 'Fichier');
  assert.equal(menuLabel(model([{ label: 'a__b_c' }]), 0), 'a_bc');
});

test('the sections of a menu become separators, never doubled nor at the ends', () => {
  const rows = readMenuEntries(model([
    { section: model([]) },
    { section: model([{ label: '_Ouvrir', action: 'app.open', accel: '<Primary>o' }]) },
    { 'x-dbusmenu-type': 'separator' },
    { section: model([{ label: 'Quitter', action: 'app.quit' }]) },
    { 'x-dbusmenu-type': 'separator' },
  ]), { app: group({ open: {}, quit: { enabled: false } }) });
  assert.deepEqual(rows.map(({ kind, label, enabled, accel }) => [kind, label, enabled, accel]),
    [['item', 'Ouvrir', true, 'Ctrl+O'], ['separator', '', true, ''], ['item', 'Quitter', false, '']]);
});

test('entries show what is on, and a change is noticed', () => {
  const items = model([{ label: 'Gras', action: 'win.bold' }, { label: 'Rouge', action: 'win.color', target: 'red' }, { label: 'Perdu', action: 'win.none' }]);
  const read = (bold) => readMenuEntries(items, { win: group({ bold: { state: variant(bold) }, color: { parameter: 's', state: variant('red') } }) });
  assert.deepEqual(read(true).map(({ mark }) => mark), ['check', 'radio', '']);
  assert.equal(read(true)[2].enabled, false);
  assert.notEqual(entriesSignature(read(true)), entriesSignature(read(false)));
  assert.equal(entriesSignature(read(true)), entriesSignature(read(true)));
});

test('only entries with a content are menus of the bar', () => {
  const file = model([]), edit = model([]);
  const menus = readTopMenus(model([{ label: '_Fichier', submenu: file, 'submenu-action': 'win.file' }, { label: 'Seul', action: 'app.x' }, { section: model([{ label: 'Édition', submenu: edit }]) }]));
  assert.deepEqual(menus.map(({ label, openAction }) => [label, openAction]), [['Fichier', 'win.file'], ['Édition', '']]);
  assert.equal(menus[1].model, edit);
  assert.equal(new Set(menus.map(({ key }) => key)).size, 2);
});

test('an accessible object is read as an entry of a menu', () => {
  const entry = (more) => accessibleProperties({ name: 'Nouvel_onglet & co', role: ROLE.menuItem, states: [0x41400100, 0], binding: 't;<Alt>f:t;<Primary>t', ...more });
  assert.deepEqual(entry({}), { label: 'Nouvel__onglet && co', enabled: true, accel: '<Primary>t' });
  assert.equal(entry({ states: [0x40400000, 0] }).enabled, false);
  assert.equal(entry({ states: [0x01000100, 0] }), null, 'a hidden entry is left out');
  assert.equal(entry({ role: ROLE.tearoff }), null);
  assert.equal(entry({ name: ' ' }), null);
  assert.deepEqual(entry({ role: ROLE.separator, name: '' }), { type: 'separator' });
  assert.equal(entry({ role: ROLE.menu, binding: '' })['children-display'], 'submenu');
  assert.equal(entry({ role: ROLE.checkItem, states: [0x41400110, 0] })['toggle-state'], 1);
  assert.equal(entry({ role: ROLE.radioItem })['toggle-type'], 'radio');
  assert.equal(mayHoldMenuBar(39), true);
  assert.equal(mayHoldMenuBar(55), false);
});

test('the window with the same title comes first, then the active one', () => {
  const frames = [{ name: 'a', states: [0, 0] }, { name: 'b', states: [2, 0] }, { name: 'c', states: [0, 0] }];
  assert.deepEqual(pickFrame(frames, 'c').map(({ name }) => name), ['c', 'b', 'a']);
  assert.equal(pickFrame(frames, 'z')[0].name, 'b');
});

test('a Flatpak application is known by its instance, the others by their process', () => {
  const cgroup = '0::/user.slice/user-1000.slice/user@1000.service/app.slice/app-flatpak-org.kde.krita-42.scope\n';
  assert.equal(flatpakScope(cgroup), 'app-flatpak-org.kde.krita-42.scope');
  assert.equal(flatpakScope('0::/user.slice/app-gnome-vlc-12.scope'), '');
  assert.equal(sameApplication({ pid: 1, scope: 'x' }, { pid: 2, scope: 'x' }), true);
  assert.equal(sameApplication({ pid: 1, scope: '' }, { pid: 2, scope: '' }), false);
  assert.equal(sameApplication({ pid: 0, scope: '' }, { pid: 0, scope: '' }), false);
});

test('each Wayland window takes the menu of its rank', () => {
  const menus = [{ windowId: 3 }, { windowId: 1 }];
  assert.equal(pickMenu(menus, 0, 2).windowId, 1);
  assert.equal(pickMenu(menus, 1, 2).windowId, 3);
  assert.equal(pickMenu(menus, 0, 1).windowId, 3);
  assert.equal(pickMenu([], 0, 1), null);
});

const facts = {
  name: 'Essai', canOpenWindow: true, desktopActions: [{ name: 'new-window', label: 'Nouvelle fenêtre' }, { name: 'private', label: 'Fenêtre privée' }],
  terminal: false, exported: new Set(['app.preferences', 'app.about', 'win.save']), windows: [{ title: 'Un', current: true }],
  canMinimize: true, canMaximize: false, maximized: false, fullscreen: false, above: true,
};
const names = (menu) => menu.children.map(({ properties }) => properties.label ?? '-');

test('an application without menus gets composed ones', () => {
  const { root, commands } = composeMenus(facts);
  assert.deepEqual(names(root), ['Fichier', 'Édition', 'Affichage', 'Fenêtre', 'Aide']);
  const [file, edit, , window] = root.children;
  assert.deepEqual(names(file), ['Nouvelle fenêtre', '-', 'Enregistrer', '-', 'Fenêtre privée', '-', 'Fermer la fenêtre', 'Quitter Essai']);
  assert.equal(names(edit).at(-1), 'Préférences');
  assert.equal(window.children[1].properties.enabled, false);
  assert.equal(window.children[2].properties['toggle-state'], 1);
  assert.deepEqual(commands.get(file.children[2].id), { kind: 'exported', group: 'win', name: 'save' });
  const ids = []; const visit = (node) => { ids.push(node.id); node.children.forEach(visit); }; visit(root);
  assert.equal(new Set(ids).size, ids.length);
});

test('a terminal keeps Ctrl+C, and the windows of an application are listed from two', () => {
  const { root } = composeMenus({ ...facts, terminal: true, exported: new Set(), windows: [{ title: 'Un', current: true }, { title: 'Deux', current: false }] });
  assert.deepEqual(names(root), ['Fichier', 'Édition', 'Affichage', 'Fenêtre']);
  const accels = root.children[1].children.map(({ properties }) => properties.accel).filter(Boolean);
  assert.ok(accels.length && accels.every((accel) => accel.startsWith('<Primary><Shift>')));
  assert.deepEqual(names(root.children[3]).slice(-2), ['Un', 'Deux']);
});

test('the style that folds the bars reads the previous key theme first', () => {
  assert.match(hiddenMenubarStyle('file:///x/gtk-keys.css'), /^@import url\("file:\/\/\/x\/gtk-keys.css"\);\nmenubar/);
  assert.match(hiddenMenubarStyle(), /^menubar/);
});
