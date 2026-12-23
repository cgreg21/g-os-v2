import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_WORKSPACES, movedNumbers, newWorkspace, raised, readWorkspaces, withWorkspace, workspaceText, workspaceTitle } from '../src/common/models/workspace-names.ts';
import { newRule, ruleText } from '../src/common/models/app-rules.ts';

const one = (id, name) => ({ id, name, icon: 'x-symbolic', concentration: false, apps: null, picture: '' });
const named = [one(1, 'Travail'), one(2, 'Perso'), one(5, 'Jeux')];

test('the names are read back, without the damaged ones and those beyond the last workspace', () => {
  assert.deepEqual(readWorkspaces(JSON.stringify([...named, one(1, 'Double'), one(9, '  '), { id: 'a', name: 'b', icon: 'c' }, one(8, 'Sans icône').name, null])), named);
  assert.equal(readWorkspaces(JSON.stringify(Array.from({ length: 9 }, (_, id) => one(id, 'x')))).length, MAX_WORKSPACES);
  for (const text of ['oups', '{}', 'null']) assert.deepEqual(readWorkspaces(text), []);
});

test('a workspace keeps its identifier when it is renamed or moved', () => {
  assert.equal(newWorkspace([]).id, 1);
  assert.equal(newWorkspace(named).id, 6);
  assert.deepEqual(withWorkspace(named, one(2, 'Maison')).map(({ name }) => name), ['Travail', 'Maison', 'Jeux']);
  assert.equal(withWorkspace(named, one(6, 'Musique')).at(-1).name, 'Musique');
  assert.deepEqual(raised(named, 5).map(({ id }) => id), [1, 5, 2]);
  assert.deepEqual(raised(named, 1), named);
  assert.deepEqual(raised(named, 7), named);
});

test('a workspace is called by its name, or by its number', () => {
  assert.deepEqual([1, 4].map((number) => workspaceTitle(named, number)), ['Travail', 'Espace 4']);
  assert.deepEqual([2, 4].map((number) => workspaceText(named, number)), ['Espace 2 : Perso', 'Espace 4']);
  assert.equal(ruleText({ ...newRule('a'), workspace: 2 }, named), 'Espace 2 : Perso');
});

test('a number follows its workspace when the names change, and comes back', () => {
  const [work, home, games] = named;
  const numbers = [0, 1, 2, 3, 4, 6];
  const both = (before, after) => numbers.map(movedNumbers(before, after));
  assert.deepEqual(both(named, [work, games, home]), [0, 1, 3, 2, 4, 6]);
  assert.deepEqual(both(named, [home, games]), [0, 3, 1, 2, 4, 6]);
  assert.deepEqual(both(named, [...named, one(7, 'Musique')]), numbers);
  assert.deepEqual(both(named, [work, one(2, 'Maison'), games]), numbers);
  assert.deepEqual(both([], named), numbers);
  for (const after of [[home, games], [games], [games, home, work], []]) assert.deepEqual(both(named, after).map(movedNumbers(after, named)), numbers);
});

test('a workspace keeps its own pinned applications, even when there are none', () => {
  const apps = (value) => readWorkspaces(JSON.stringify([{ ...one(1, 'Travail'), apps: value }]))[0].apps;
  assert.deepEqual([['a', 'b'], [], ['a', 3, null], null, 'a', undefined].map(apps), [['a', 'b'], [], ['a'], null, null, null]);
});

test('the names saved before the concentration mode are kept', () => {
  assert.deepEqual(readWorkspaces('[{"id":1,"name":"Travail","icon":"a"},{"id":2,"name":"Perso","icon":"b","concentration":true}]').map(({ concentration }) => concentration), [false, true]);
});
