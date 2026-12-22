import assert from 'node:assert/strict';
import {readFileSync, globSync} from 'node:fs';
import test from 'node:test';

// A signal is read with `name()`, but a style class or a CSS property is plain text: `class="g-os-title()"` styles nothing.
test('class names and CSS texts of the templates hold no signal call', () => {
    for (const file of globSync('src/**/*.gtpl')) {
        const template = readFileSync(file, 'utf8');
        const texts = [...template.matchAll(/\sclass="([^"]*)"/g), ...template.matchAll(/\[(?:class|style)\]="([^"]*)"/g)]
            .flatMap(([attribute, value]) => attribute.trim().startsWith('[') ? [...value.matchAll(/'([^']*)'/g)].map(([, text]) => text) : [value]);
        for (const text of texts)
            assert.doesNotMatch(text, /\(\)/, `${file}: ${text}`);
    }
});
