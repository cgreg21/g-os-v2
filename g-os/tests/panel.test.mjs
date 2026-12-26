import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PANEL_LAYOUT, normalizePanelLayout, placePanelLayoutEntry, resetPanelLayoutEntry, backgroundAppLayoutId }
  from '../dist/panel/models/panel-layout.js';
import { calculatePanelButtonMetrics } from '../dist/panel/models/panel-button-metrics.js';

test('an empty saved layout gives the default layout', () => {
  assert.deepEqual(normalizePanelLayout([]), DEFAULT_PANEL_LAYOUT);
});

test('moving an item places it before its new neighbour, and reset puts it back', () => {
  const layout = normalizePanelLayout([]);
  const moved = placePanelLayoutEntry(layout, 'clock', 'left', 'launcher');
  assert.equal(moved.find((entry) => entry.endsWith(':clock')), 'left:clock');
  assert.ok(moved.indexOf('left:clock') < moved.indexOf('left:launcher'));
  const reset = resetPanelLayoutEntry(moved, 'clock');
  assert.equal(reset.find((entry) => entry.endsWith(':clock')), DEFAULT_PANEL_LAYOUT.find((entry) => entry.endsWith(':clock')));
});

test('background application icons join the layout', () => {
  const id = backgroundAppLayoutId('org.example.App');
  assert.ok(normalizePanelLayout([], [id]).some((entry) => entry.endsWith(`:${id}`)));
});

test('button metrics fit the panel height', () => {
  const metrics = calculatePanelButtonMetrics({ panelHeight: 32, panelVerticalPadding: 2, buttonPadding: 4, itemSpacing: 6, textScale: 100 });
  assert.ok(metrics.iconSize > 0 && metrics.iconSize <= 32);
  assert.ok(metrics.fontSize > 0);
});

test('the texts and the icons of the bar are readable with the default settings', () => {
  const schema = readFileSync(new URL('../schemas/org.gnome.shell.extensions.g-os-2.gschema.xml', import.meta.url), 'utf8');
  const value = (key) => Number(schema.match(new RegExp(`name="${key}"[^]*?<default>(\\d+)</default>`))[1]);
  const metrics = calculatePanelButtonMetrics({
    panelHeight: value('panel-height'), panelVerticalPadding: value('panel-padding-vertical'),
    buttonPadding: value('panel-icon-padding'), textScale: value('panel-text-scale'),
  });
  assert.ok(metrics.fontSize >= 11, `font ${metrics.fontSize}`);
  assert.ok(metrics.iconSize >= 16, `icon ${metrics.iconSize}`);
});

test('the shadows of the bar follow their settings, and a widget keeps its own text shadow', async () => {
  const { panelShadowStyle, withPanelTextShadow } = await import('../dist/panel/models/panel-shadow.js');
  assert.match(panelShadowStyle(true), /^box-shadow: 0 .*rgba/);
  assert.equal(panelShadowStyle(false), 'box-shadow: none;');
  const off = withPanelTextShadow('padding: 0;', false);
  assert.equal(off, 'padding: 0; text-shadow: none;');
  const on = withPanelTextShadow(off, true);
  assert.match(on, /^padding: 0; text-shadow: 0 1px 3px rgba\([^)]*\);$/);
  assert.equal(withPanelTextShadow(on, true), on);
  assert.equal(withPanelTextShadow(on, false), off);
  assert.equal(withPanelTextShadow('text-shadow: 1px 1px 2px red;', false), 'text-shadow: 1px 1px 2px red;');
});

test('a floating bar lies flush while a window is maximized under it', async () => {
  const { panelInset, panelPlacement } = await import('../dist/panel/models/panel-placement.js');
  assert.equal(panelInset(true, 12), 12);
  assert.equal(panelInset(true, 12, true), 0);
  assert.equal(panelInset(false, 12, false), 0);
  assert.deepEqual(panelPlacement({ x: 0, y: 0, width: 1920 }, true, 12, true), { x: 0, y: 0, width: 1920 });
  assert.deepEqual(panelPlacement({ x: 0, y: 0, width: 1920 }, true, 12), { x: 12, y: 12, width: 1896 });
});

test('a floating bar reserves its height plus twice its gap at the top of the monitor, flush otherwise', async () => {
  const { panelReservation } = await import('../dist/panel/models/panel-placement.js');
  const screen = { x: 0, y: 0, width: 1920 };
  assert.deepEqual(panelReservation(screen, 32, true, 12), { x: 0, y: 0, width: 1920, height: 32 + 24 });
  assert.deepEqual(panelReservation(screen, 32, true, 12, true), { x: 0, y: 0, width: 1920, height: 32 });
  assert.deepEqual(panelReservation(screen, 32, false, 12), { x: 0, y: 0, width: 1920, height: 32 });
});

test('the bar is above the strip that reserves its space, so that drags reach its zones', () => {
  const source = readFileSync(new URL('../src/panel/services/panel-bar.ts', import.meta.url), 'utf8');
  const strip = source.indexOf('addChrome(this.reservation');
  const bar = source.indexOf('addChrome(this.panel');
  assert.ok(strip > 0 && bar > strip);
});

test('the font of the bar is a family name, and nothing else gets into the style', async () => {
  const { panelFontStyle } = await import('../dist/panel/models/panel-shadow.js');
  assert.equal(panelFontStyle(''), '');
  assert.equal(panelFontStyle('Inter Display'), 'font-family: "Inter Display";');
  assert.equal(panelFontStyle('x"; color: red; {'), 'font-family: "x color: red";');
});
