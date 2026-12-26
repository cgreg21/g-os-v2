import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** WidgetFileSystem for tests, on the real file system. */
export const nodeFileSystem = {
  exists: (path) => existsSync(path),
  readText: (path) => readFileSync(path, 'utf8'),
  writeTextAtomic: (path, text) => {
    writeFileSync(`${path}.tmp`, text);
    renameSync(`${path}.tmp`, path);
  },
  list: (path) => readdirSync(path, { withFileTypes: true }).map((entry) => ({
    name: entry.name,
    type: entry.isDirectory() ? 'directory' : entry.isFile() ? 'file' : 'other',
    size: entry.isFile() ? lstatSync(join(path, entry.name)).size : 0,
    modified: Math.round(lstatSync(join(path, entry.name)).mtimeMs * 1000),
  })),
  makeDirectory: (path) => mkdirSync(path, { recursive: true }),
  copyFile: (source, destination) => copyFileSync(source, destination),
  remove: (path) => rmSync(path, { recursive: true, force: true }),
  rename: (source, destination) => renameSync(source, destination),
  uri: (path) => pathToFileURL(path).href,
};
