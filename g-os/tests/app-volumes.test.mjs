import assert from 'node:assert/strict';
import test from 'node:test';
import { appVolume, desktopIds, isAppStream } from '../dist/panel/models/app-volumes.js';

const stream = (volume, is_muted = false) => ({ volume, is_muted });
const origin = (name, is_event_stream = false) => ({ is_event_stream, get_name: () => name });

test('the volume of an application is the one of its loudest stream', () => {
  assert.deepEqual(appVolume([stream(100), stream(300)]), { volume: 300, muted: false });
  assert.deepEqual(appVolume([stream(100), stream(300, true)]), { volume: 100, muted: false });
});

test('an application is muted when none of its streams can be heard, and keeps its volume', () => {
  assert.deepEqual(appVolume([stream(100, true), stream(300, true)]), { volume: 300, muted: true });
  assert.deepEqual(appVolume([stream(0)]), { volume: 0, muted: true });
  assert.deepEqual(appVolume([]), { volume: 0, muted: true });
});

test('the alerts of the system and the screen reader are not applications', () => {
  assert.equal(isAppStream(origin('Firefox')), true);
  assert.equal(isAppStream(origin(null)), true);
  assert.equal(isAppStream(origin('GNOME Shell', true)), false);
  assert.equal(isAppStream(origin('speech-dispatcher-dummy')), false);
});

test('the desktop file of a stream is looked for from its id, then its names', () => {
  assert.deepEqual(desktopIds('org.mozilla.firefox', null, 'Firefox'),
    ['org.mozilla.firefox.desktop', 'Firefox.desktop', 'firefox.desktop']);
  assert.deepEqual(desktopIds('a.desktop', undefined, '', 'Google Chrome'),
    ['a.desktop', 'Google Chrome.desktop', 'google chrome.desktop', 'google-chrome.desktop']);
});
