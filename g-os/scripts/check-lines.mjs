// KISS rule of g-os 2: no source file above 400 lines. Run by `npm test`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const MAX_LINES = 400;
const project = resolve(import.meta.dirname, '..');
const roots = ['src', 'scripts', 'tests'];
const offenders = [];
const walk = (directory) => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(ts|mjs|js|gtpl)$/.test(entry.name)) {
      const lines = readFileSync(path, 'utf8').split('\n').length;
      if (lines > MAX_LINES) offenders.push(`${relative(project, path)} : ${lines} lignes`);
    }
  }
};
for (const root of roots) walk(join(project, root));
if (offenders.length > 0) {
  console.error(`Fichiers de plus de ${MAX_LINES} lignes :\n- ${offenders.join('\n- ')}`);
  process.exit(1);
}
console.log(`Tous les fichiers font ${MAX_LINES} lignes ou moins.`);
