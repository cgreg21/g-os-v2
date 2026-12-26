import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinedStyles } from '../dist/widget-system/models/joined-styles.js';

test('the stylesheets are put together in order, and their files are still found', () => {
  const text = joinedStyles([
    { text: '.a { background-image: url("pictures/a.png"); }', folder: 'file:///w/a' },
    { text: ".b { background-image: url( 'b.svg' ); border-image: url(b.png) 3; }", folder: 'file:///w/b' },
    { text: '.c { background-image: url("file:///c.png"); } .d { background-image: url(resource:///d.svg); } .e { background-image: url("/e.png"); }', folder: 'file:///w/c' },
  ]);
  assert.equal(text, ['.a { background-image: url("file:///w/a/pictures/a.png"); }',
    '.b { background-image: url("file:///w/b/b.svg"); border-image: url("file:///w/b/b.png") 3; }',
    '.c { background-image: url("file:///c.png"); } .d { background-image: url(resource:///d.svg); } .e { background-image: url("/e.png"); }'].join('\n'));
});
