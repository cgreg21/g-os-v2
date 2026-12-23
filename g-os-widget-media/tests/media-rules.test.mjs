// Pure rules of the media widget: they run here, without GNOME Shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverStyle } from '../dist/services/media-drawing.js';
import { mediaViewMetrics } from '../dist/services/media-metrics.js';
import { EMPTY, mediaCompact, mediaControls } from '../dist/services/media-view.js';

const desktop = { width: 400, height: 300, constrainedHeight: false };

test('the desktop cover is at most 88 px and never smaller than 24 px', () => {
  const large = mediaViewMetrics({ ...desktop, width: 2000 });
  assert.equal(large.cover, 88);
  assert.equal(mediaViewMetrics({ ...desktop, width: 40 }).cover, 24);
  assert.equal(large.showIdentity, true);
  assert.equal(mediaViewMetrics({ ...desktop, width: 150 }).showIdentity, false);
});

test('on the default card, the cover fills the height between equal margins', () => {
  const { cover, control } = mediaViewMetrics({ width: 256, height: 160, constrainedHeight: true });
  assert.equal(12 + cover + 10 + control + 12, 160);
});

test('a constrained height shrinks the cover and hides the artist when very short', () => {
  const short = mediaViewMetrics({ ...desktop, width: 400, height: 60, constrainedHeight: true });
  assert.ok(short.cover <= 60 - 16 - short.control - 8 || short.cover === 24);
  assert.equal(short.showArtist, false);
  assert.equal(short.showIdentity, false);
});

test('a large card has a larger cover, and four controls always fit in the width', () => {
  assert.equal(mediaViewMetrics({ ...desktop, width: 2000, height: 1000, constrainedHeight: true }).cover, 240);
  for (const width of [128, 192, 256, 400]) {
    const { control } = mediaViewMetrics({ ...desktop, width, constrainedHeight: true });
    assert.ok(4 * (control + 8) <= width - 24, `${width}: ${control}`);
  }
});

test('the style of the cover has its address, without what could end it', () => {
  assert.equal(coverStyle('', 40, 8), 'width: 40px; height: 40px; border-radius: 8px;');
  assert.match(coverStyle('file:///tmp/a.png', 40, 8), /background-image: url\("file:\/\/\/tmp\/a\.png"\); background-size: cover;$/);
  assert.match(coverStyle('file:///a"); color: red; (\'b', 40, 8), /url\("file:\/\/\/a%22%29;%20color:%20red;%20%28%27b"\)/);
});

test('with no player, the controls are disabled and the cycle button hidden', () => {
  const controls = mediaControls(EMPTY);
  assert.deepEqual(controls.map(control => control.action), ['previous', 'playPause', 'next', 'cycle']);
  assert.ok(controls.every(control => control.enabled === false));
  assert.equal(controls.find(control => control.action === 'cycle').visible, false);
});

test('the play button shows pause while playing, and the cycle button shows with several players', () => {
  const state = { ...EMPTY, canPrevious: true, canPlay: true, canNext: false, playing: true, playerCount: 2 };
  const controls = mediaControls(state);
  const play = controls.find(control => control.action === 'playPause');
  assert.equal(play.icon, 'media-playback-pause-symbolic');
  assert.equal(play.name, 'Mettre en pause');
  assert.equal(play.style, 'button g-os-media-control g-os-media-control-primary');
  assert.equal(controls.find(control => control.action === 'next').enabled, false);
  assert.equal(controls.find(control => control.action === 'cycle').visible, true);
});

test('the bar and the Dock have the controls of the desktop, and none without a player', () => {
  const done = [];
  const state = { ...EMPTY, player: 'lecteur', title: 'Titre', artist: 'Artiste', cover: 'file:///a.png', canPrevious: true, canPlay: true, playing: true, playerCount: 1 };
  const view = mediaCompact(state, 0.4, (action) => done.push(action));
  assert.deepEqual([view.title, view.detail, view.progress, view.showControl], ['Titre', 'Artiste', 0.4, false]);
  assert.deepEqual(view.controls.map(({ enabled, primary }) => [enabled, primary]), [[true, false], [true, true], [false, false]]);
  view.controls[1].run();
  assert.deepEqual(done, ['playPause']);
  assert.equal(mediaCompact({ ...state, playerCount: 2 }, null, () => {}).controls.length, 4);
  assert.deepEqual(mediaCompact(EMPTY, null, () => {}).controls, []);
});
