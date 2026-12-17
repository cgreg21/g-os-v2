// Installs the widgets bundled with g-os into build/bundled-widgets/, from widgets.lock.json.
//
// Each widget comes from the release of its own repository:
//   https://github.com/<repository>/releases/download/v<version>/<id>-<version>.zip
// and its SHA-256 must match the lock. For development, widgets.local.json (not committed) maps an id to a
// local package folder, for example {"clock": "../g-os-widget-clock/dist-widget/clock"}.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { WidgetStore } from '../dist/widget-system/models/store.js';
import { nodeFileSystem } from './node-file-system.mjs';

const project = resolve(import.meta.dirname, '..');
const lock = JSON.parse(readFileSync(join(project, 'widgets.lock.json'), 'utf8'));
const localPath = join(project, 'widgets.local.json');
const local = existsSync(localPath) ? JSON.parse(readFileSync(localPath, 'utf8')) : {};
const output = join(project, 'build', 'bundled-widgets');
rmSync(output, { recursive: true, force: true });
const store = new WidgetStore(nodeFileSystem, output);

for (const [id, { repository, version, sha256 }] of Object.entries(lock.widgets)) {
  let folder;
  if (local[id]) {
    folder = resolve(project, local[id]);
    process.stdout.write(`${id}: dossier local ${folder}\n`);
  } else {
    if (!sha256) throw new Error(`${id} ${version} : pas de sha256 dans widgets.lock.json. Publiez la release, ou indiquez un dossier local dans widgets.local.json.`);
    const url = `https://github.com/${repository}/releases/download/v${version}/${id}-${version}.zip`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${id} : ${url} a repondu ${response.status}.`);
    const archive = Buffer.from(await response.arrayBuffer());
    const digest = createHash('sha256').update(archive).digest('hex');
    if (digest !== sha256) throw new Error(`${id} : SHA-256 ${digest} different de widgets.lock.json (${sha256}).`);
    const temporary = mkdtempSync(join(tmpdir(), `g-os-widget-${id}-`));
    writeFileSync(join(temporary, 'widget.zip'), archive);
    execFileSync('unzip', ['-q', join(temporary, 'widget.zip'), '-d', join(temporary, 'package')]);
    folder = join(temporary, 'package', id);
    process.stdout.write(`${id}: ${url}\n`);
  }
  const installed = store.install(folder);
  if (installed.manifest.id !== id || installed.manifest.version !== version) {
    throw new Error(`${id} : le paquet contient ${installed.manifest.id} ${installed.manifest.version}, widgets.lock.json attend ${id} ${version}.`);
  }
}
process.stdout.write(`Widgets fournis prets dans ${output}\n`);
