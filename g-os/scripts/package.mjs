// Stages the extension in build/<uuid>/ (compiled code, embedded GEF runtime, schemas, stylesheet, icons and
// bundled widgets), compiles the schemas, then zips it.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { stageShellExtension } from 'gnome-extension-framework/scripts/package-shell.mjs';

const project = resolve(import.meta.dirname, '..');
const { uuid } = JSON.parse(readFileSync(join(project, 'metadata.json'), 'utf8'));
const stage = join(project, 'build', uuid);
rmSync(stage, { recursive: true, force: true });
await stageShellExtension(project, stage);
for (const item of ['schemas', 'icons', 'terminal', 'icloud', 'nautilus', 'stylesheet.css']) cpSync(join(project, item), join(stage, item), { recursive: true });
execFileSync('glib-compile-schemas', ['--strict', join(stage, 'schemas')], { stdio: 'inherit' });
const widgets = join(project, 'build', 'bundled-widgets');
if (existsSync(widgets)) cpSync(widgets, join(stage, 'widgets'), { recursive: true });
const archive = join(project, 'build', `${uuid}.shell-extension.zip`);
rmSync(archive, { force: true });
execFileSync('zip', ['-qr', archive, '.'], { cwd: stage });
process.stdout.write(`Extension prete : ${archive}\nInstallation : gnome-extensions install --force ${archive}\n`);
