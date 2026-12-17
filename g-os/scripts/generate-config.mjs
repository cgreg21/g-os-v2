// Generates metadata.json and schemas/<id>.gschema.xml from config.json, the single source of the extension
// metadata and of every GSettings key (type, default, range, summary).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** GVariant text of a JSON default: strings use single quotes as in GSettings schemas. */
function variant(value) {
  if (Array.isArray(value)) return `[${value.map(variant).join(', ')}]`;
  if (typeof value === 'string') return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([key, item]) => `${variant(key)}: ${variant(item)}`).join(', ')}}`;
  return JSON.stringify(value);
}

export function generateConfiguration(root = process.cwd()) {
  const config = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'));
  if (!config.extension?.uuid || config.extension['settings-schema'] !== config.settings?.id) {
    throw new Error('config.json : extension.settings-schema doit valoir settings.id.');
  }
  const keys = Object.entries(config.settings.keys).map(([name, key]) => {
    if (!key.type || !Object.hasOwn(key, 'default')) throw new Error(`${name} : type ou valeur par defaut manquant.`);
    if (key.range && (key.default < key.range.min || key.default > key.range.max)) throw new Error(`${name} : valeur par defaut hors limites.`);
    return [
      `    <key name="${escape(name)}" type="${escape(key.type)}">`,
      ...(key.range ? [`      <range min="${key.range.min}" max="${key.range.max}"/>`] : []),
      `      <default>${escape(variant(key.default))}</default>`,
      `      <summary>${escape(key.summary ?? name)}</summary>`,
      ...(key.description ? [`      <description>${escape(key.description)}</description>`] : []),
      '    </key>',
    ].join('\n');
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<schemalist>\n  <schema id="${escape(config.settings.id)}" path="${escape(config.settings.path)}">\n${keys.join('\n')}\n  </schema>\n</schemalist>\n`;
  mkdirSync(join(root, 'schemas'), { recursive: true });
  writeFileSync(join(root, 'metadata.json'), `${JSON.stringify(config.extension, null, 2)}\n`);
  writeFileSync(join(root, 'schemas', `${config.settings.id}.gschema.xml`), xml);
  return config;
}

if (import.meta.url === `file://${process.argv[1]}`) generateConfiguration(resolve(import.meta.dirname, '..'));
