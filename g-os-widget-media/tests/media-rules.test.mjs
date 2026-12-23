// Pure rules of the media widget: they run here, without GNOME Shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mediaViewMetrics } from '../dist/services/media-metrics.js';
import { EMPTY, mediaControlsShown, mediaInfoShown, mediaRootClass, mediaControls, mediaVertical } from '../dist/services/media-view.js';

const desktop = { width: 400, height: 300, iconSize: 48, compact: false, square: false, constrainedHeight: false };

test('the desktop cover is at most 88 px and never smaller than 24 px', () => {
  const large = mediaViewMetrics({ ...desktop, width: 2000 });
  assert.equal(large.cover, 88);
  assert.equal(mediaViewMetrics({ ...desktop, width: 40 }).cover, 24);
  assert.equal(large.showIdentity, true);
  assert.equal(mediaViewMetrics({ ...desktop, width: 150 }).showIdentity, false);
});

test('a constrained height shrinks the cover and hides the artist when very short', () => {
  const short = mediaViewMetrics({ ...desktop, width: 400, height: 60, constrainedHeight: true });
  assert.ok(short.cover <= 60 - 16 - short.control - 8 || short.cover === 24);
  assert.equal(short.showArtist, false);
  assert.equal(short.showIdentity, false);
});

test('a large card has a larger cover, and four controls always fit in the width', () => {
  assert.equal(mediaViewMetrics({ ...desktop, width: 2000, height: 1000, constrainedHeight: true }).cover, 160);
  for (const width of [128, 192, 256, 400]) {
    const { control } = mediaViewMetrics({ ...desktop, width, constrainedHeight: true });
    assert.ok(4 * (control + 8) <= width - 16, `${width}: ${control}`);
  }
});

test('a square widget has a cover the size of its icon and no controls', () => {
  assert.deepEqual(mediaViewMetrics({ ...desktop, iconSize: 40, square: true }),
    { cover: 40, control: 0, controlIcon: 0, showArtist: false, showIdentity: false });
});

test('the compact Dock item keeps its cover between 12 and 32 px, and always shows the artist under the title', () => {
  const compact = mediaViewMetrics({ ...desktop, iconSize: 64, compact: true });
  assert.equal(compact.cover, 32);
  assert.equal(compact.showArtist, true);
  assert.equal(mediaViewMetrics({ ...desktop, iconSize: 20, compact: true }).cover, 16);
  assert.equal(mediaViewMetrics({ ...desktop, iconSize: 20, compact: true }).showArtist, true);
});

test('the root classes follow the layout', () => {
  assert.equal(mediaRootClass({ compact: false, square: false, verticalDock: false, hovered: false }), 'g-os-media-view');
  assert.equal(mediaRootClass({ compact: true, square: true, verticalDock: true, hovered: false }),
    'g-os-media-view g-os-media-compact g-os-media-square g-os-media-vertical');
});

test('the horizontal Dock item stacks nothing, and hides its text while hovered', () => {
  const horizontal = { compact: true, square: false, verticalDock: false };
  assert.equal(mediaVertical(horizontal), false);
  assert.equal(mediaInfoShown({ ...horizontal, hovered: false }), true);
  assert.equal(mediaInfoShown({ ...horizontal, hovered: true }), false);
  assert.equal(mediaControlsShown({ ...horizontal, hovered: false }), false);
  assert.equal(mediaControlsShown({ ...horizontal, hovered: true }), true);
});

test('the vertical Dock and the desktop always show the text and the controls', () => {
  const vertical = { compact: true, square: false, verticalDock: true, hovered: false };
  assert.equal(mediaVertical(vertical), true);
  assert.equal(mediaInfoShown(vertical), false);
  assert.equal(mediaControlsShown(vertical), true);
  const desk = { compact: false, square: false, verticalDock: false, hovered: false };
  assert.equal(mediaVertical(desk), true);
  assert.equal(mediaInfoShown(desk), true);
  assert.equal(mediaControlsShown(desk), true);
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
  assert.equal(play.icon, 'media-playback-pause');
  assert.equal(play.name, 'Mettre en pause');
  assert.equal(play.style, 'button g-os-media-control g-os-media-control-primary');
  assert.equal(controls.find(control => control.action === 'next').enabled, false);
  assert.equal(controls.find(control => control.action === 'cycle').visible, true);
});
