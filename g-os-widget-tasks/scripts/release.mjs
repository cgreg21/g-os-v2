// Zips dist-widget/<id>/ as dist-widget/<id>-<version>.zip and prints its SHA-256, to attach to the GitHub
// release v<version> and to copy into the widgets.lock.json of g-os.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
const { id, version } = JSON.parse(readFileSync(join(project, 'widget.json'), 'utf8'));
const { version: packageVersion } = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
if (version !== packageVersion) throw new Error(`widget.json (${version}) et package.json (${packageVersion}) n'ont pas la meme version.`);
const archive = join(project, 'dist-widget', `${id}-${version}.zip`);
rmSync(archive, { force: true });
execFileSync('zip', ['-qrX', archive, id], { cwd: join(project, 'dist-widget') });
const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
process.stdout.write(`${archive}\nsha256 ${sha256}\n\nwidgets.lock.json de g-os :\n${JSON.stringify({ [id]: { repository: `cgreg21/${JSON.parse(readFileSync(join(project, 'package.json'), 'utf8')).name}`, version, sha256 } }, null, 2)}\n`);
