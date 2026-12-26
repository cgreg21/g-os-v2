// Checks faces and draws their picture, with the code of the widget (FACES.md):
//   npm run face -- <folder>…            checks each face and writes its preview.png
//   npm run face -- <folder> out.png 400 [square]   draws one of them elsewhere, at another size
//   npm run face                         does it for the faces of the widget
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bundleCompiledEntries } from 'gnome-extension-framework/scripts/bundle-gjs.mjs';

const project = resolve(import.meta.dirname, '..');
const own = join(project, 'assets', 'faces');
const given = process.argv.slice(2);
const one = given[1]?.endsWith('.png');
const folders = (given.length === 0 ? readdirSync(own).map((id) => join(own, id)) : one ? given.slice(0, 1) : given).map((path) => resolve(path));
const stage = mkdtempSync(join(tmpdir(), 'g-os-face-'));
try {
  await bundleCompiledEntries(project, stage, { entries: ['scripts/draw-face.js'] });
  const options = one ? [resolve(given[1]), ...given.slice(2)] : [];
  execFileSync('gjs', ['-m', join(stage, 'scripts', 'draw-face.js'), String(folders.length), ...folders, ...options], { stdio: 'inherit' });
} catch (error) {
  if (error.status === undefined) throw error;
  process.exitCode = 1;
} finally {
  rmSync(stage, { recursive: true, force: true });
}
