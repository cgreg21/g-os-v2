// Stages the compiled extension with every module as its own file, so the GTK smoke test can import single modules.
import {rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {stageShellExtension} from 'gnome-extension-framework/scripts/package-shell.mjs';

const project = resolve(import.meta.dirname, '..', '..');
const stage = resolve(project, 'build', 'gtk-test');
await rm(stage, {recursive: true, force: true});
await stageShellExtension(project, stage, {allModules: true});
for (const item of ['schemas', 'icons', 'terminal', 'icloud', 'stylesheet.css']) cpSync(join(project, item), join(stage, item), {recursive: true});
const widgets = join(project, 'build', 'bundled-widgets');
if (existsSync(widgets)) cpSync(widgets, join(stage, 'widgets'), {recursive: true});
execFileSync('glib-compile-schemas', ['--strict', join(stage, 'schemas')], {stdio: 'inherit'});
process.stdout.write(`GTK test stage: ${stage}\n`);
