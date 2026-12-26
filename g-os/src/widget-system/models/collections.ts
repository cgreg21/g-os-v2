import type { Catalog, CatalogEntry } from './catalog.ts';
import type { ConfigurationField } from './instances.ts';
import { joinPath, type WidgetFileSystem } from './file-system.ts';
import { isRecord } from 'gnome-extension-framework/runtime';

/**
 * The choices a user can add to an option of a widget, one folder each: the faces of a clock. They are data that the
 * widget reads; g-os only finds them, and shows them beside the choices of the package.
 */
export interface Collection {
  /** Their folder, in the data of g-os: `faces` for `~/.local/share/g-os-2/faces/<choice>/`. */
  readonly folder: string;
  /** The JSON file that describes a choice, with its `name`. */
  readonly file: string;
  /** The options that wait for this one, with the property a choice has when they are of use to it: `{"info-top": "slots.top"}`. */
  readonly options?: Readonly<Record<string, string>>;
}

export interface AddedChoice {
  /** What the option is worth, apart from the choices of the package. */
  readonly value: string;
  /** The address of its folder. */
  readonly folder: string;
  /** Where the widget can draw its picture, when its folder has no `preview.png`. */
  readonly picture: string;
  /** Changes with the files of the folder. */
  readonly revision: string;
}

/** Where the user puts what is added, and where the pictures that were drawn for it are. */
export interface CollectionRoots {
  readonly data: string;
  readonly cache: string;
}

const ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const MOST_ITEMS = 100;
const MOST_BYTES = 256 * 1024;
const ADDED = 'user:';
const PREVIEW = 'preview.png';

export function collectionError(field: ConfigurationField, fields: readonly ConfigurationField[]): string | undefined {
  const { collection } = field;
  if (collection === undefined) return undefined;
  const right = isRecord(collection) && field.type === 'select' && Array.isArray(field.pictures)
    && /^[a-z][a-z0-9-]{0,31}$/.test(String(collection.folder)) && collection.folder !== 'widgets' && /^[a-z][a-z0-9-]{0,31}\.json$/.test(String(collection.file))
    && (collection.options === undefined || (isRecord(collection.options) && Object.entries(collection.options).every(([key, path]) => typeof path === 'string'
      && Array.isArray(fields.find((other) => other?.key === key)?.when?.[field.key]))));
  return right ? undefined : `${field.key} : "collection" invalide.`;
}

/** The collections of the widgets, by folder. */
export const collectionFolders = (catalog: Catalog): string[] =>
  [...new Set([...catalog.entries.values()].flatMap(({ manifest }) => (manifest.configuration ?? []).flatMap(({ collection }) => collection?.folder ?? [])))];

interface Found extends AddedChoice {
  readonly name: string;
  readonly preview: string;
  readonly data: unknown;
}

function readChoice(fs: WidgetFileSystem, roots: CollectionRoots, { folder, file }: Collection, id: string): Found | null {
  const directory = joinPath(roots.data, folder, id);
  const picture = joinPath(roots.cache, folder, `${id}.png`);
  try {
    const files = fs.list(directory);
    const described = files.find((entry) => entry.name === file && entry.type === 'file');
    if (!described) return null;
    let data: unknown;
    try {
      data = described.size <= MOST_BYTES ? JSON.parse(fs.readText(joinPath(directory, file))) : null;
    } catch {
      // It stays in the list: the widget tells its author what is wrong with it.
    }
    const name = isRecord(data) && typeof data.name === 'string' ? data.name.trim().slice(0, 64) : '';
    const preview = files.some((entry) => entry.name === PREVIEW && entry.type === 'file') ? joinPath(directory, PREVIEW) : fs.exists(picture) ? picture : '';
    return { value: `${ADDED}${id}`, folder: fs.uri(directory), picture, name: name || id, preview, data,
      revision: files.map((entry) => `${entry.name}:${entry.size}:${entry.modified ?? 0}`).sort().join('|') };
  } catch {
    return null;
  }
}

function readChoices(fs: WidgetFileSystem, roots: CollectionRoots, collection: Collection): Found[] {
  const folder = joinPath(roots.data, collection.folder);
  if (!fs.exists(folder)) return [];
  return fs.list(folder).filter((entry) => entry.type === 'directory' && ID.test(entry.name)).slice(0, MOST_ITEMS)
    .flatMap((entry) => readChoice(fs, roots, collection, entry.name) ?? [])
    .sort((one, other) => one.name.localeCompare(other.name, 'fr'));
}

const has = (data: unknown, path: string): boolean =>
  path.split('.').reduce<unknown>((value, part) => (isRecord(value) && Object.hasOwn(value, part) ? value[part] : undefined), data) !== undefined;

function extended(fs: WidgetFileSystem, roots: CollectionRoots, entry: CatalogEntry): CatalogEntry {
  let fields = entry.manifest.configuration ?? [];
  const added: Record<string, readonly AddedChoice[]> = {};
  for (const { key, collection } of fields) {
    if (!collection) continue;
    const found = readChoices(fs, roots, collection);
    added[key] = found.map(({ value, folder, picture, revision }) => ({ value, folder, picture, revision }));
    fields = fields.map((field): ConfigurationField => {
      if (field.key === key) {
        const choices = field.choices ?? [];
        return { ...field, choices: [...choices, ...found.map(({ value }) => value)], labels: [...field.labels ?? choices, ...found.map(({ name }) => name)],
          pictures: [...field.pictures ?? [], ...found.map(({ preview }) => preview)] };
      }
      const [path, waited] = [collection.options?.[field.key], field.when?.[key]];
      return path && Array.isArray(waited) ? { ...field, when: { ...field.when, [key]: [...waited, ...found.filter(({ data }) => has(data, path)).map(({ value }) => value)] } } : field;
    });
  }
  return { ...entry, manifest: { ...entry.manifest, configuration: fields }, added };
}

/** The catalog with what the user added to the options of its widgets. */
export function withCollections(catalog: Catalog, fs: WidgetFileSystem, roots: CollectionRoots): Catalog {
  return { ...catalog, entries: new Map([...catalog.entries].map(([id, entry]) =>
    [id, entry.manifest.configuration?.some(({ collection }) => collection) ? extended(fs, roots, entry) : entry])) };
}

/** Changes when what an instance shows was changed on the disk: only this widget has to be made again. */
export const addedRevision = (entry: Pick<CatalogEntry, 'added'> | undefined, config: Readonly<Record<string, unknown>>): string =>
  Object.entries(entry?.added ?? {}).map(([key, choices]) => choices.find(({ value }) => value === config[key])?.revision ?? '').join('|');
