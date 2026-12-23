import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaptedColor, contrast, isDarkText, withoutChosenColors } from '../dist/widget-system/models/adaptive-color.js';

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];
const RED = [255, 69, 58];
const over = (mode, own, behind, around = behind) => adaptedColor(mode, own, behind, around);

test('every colour of a widget can be read on any wallpaper', () => {
  const wallpapers = [BLACK, WHITE, [119, 119, 119], [128, 128, 128], [200, 136, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255], [58, 148, 74], [26, 16, 18]];
  for (const mode of ['Contraste', 'Teintes']) {
    for (const behind of wallpapers) {
      for (const own of [WHITE, BLACK, [128, 128, 128], RED, [48, 209, 88]]) {
        const color = over(mode, own, behind);
        assert.ok(color.every((value) => Number.isInteger(value) && value >= 0 && value <= 255), `${color}`);
        assert.ok(contrast(color, behind) >= 2.95, `${mode} ${own} sur ${behind} : ${color}`);
      }
    }
  }
});

test('greys follow the wallpaper; a vivid colour stays while it can be read', () => {
  assert.deepEqual(over('Contraste', WHITE, [32, 16, 16]), [245, 245, 247]);
  assert.deepEqual(over('Contraste', WHITE, [232, 216, 216]), [28, 28, 30]);
  assert.deepEqual(over('Contraste', RED, BLACK), RED);
  const [red, green] = over('Contraste', RED, [181, 54, 44]);
  assert.ok(red > green && red !== RED[0] | green !== RED[1]);
});

test('a tint has the hue of what is under the whole widget; a grey wallpaper gives none', () => {
  const [red, green, blue] = over('Teintes', WHITE, [20, 20, 40], [64, 16, 16]);
  assert.ok(red > green && green === blue);
  assert.deepEqual(over('Teintes', WHITE, [32, 32, 32]), [245, 245, 247]);
});

test('the texts of a widget stay alike, except where one could not be read', () => {
  const around = [40, 40, 40];
  assert.deepEqual(over('Contraste', WHITE, [125, 125, 125], around), [245, 245, 247]);
  assert.deepEqual(over('Contraste', WHITE, [240, 240, 240], around), [28, 28, 30]);
  assert.equal(isDarkText(around), false);
  assert.equal(isDarkText(WHITE), true);
});

test('a colour that is not offered while they are adapted gives way to white', () => {
  const fields = [{ key: 'color', type: 'color', when: { 'adaptive-colors': 'Choisies' } }, { key: 'low', type: 'color' }];
  assert.deepEqual(withoutChosenColors(fields, { color: '#000000', low: '#ff0000', size: 3 }), { color: '#ffffff', low: '#ff0000', size: 3 });
});
