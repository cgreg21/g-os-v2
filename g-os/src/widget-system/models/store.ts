import { GOS_WIDGET_PACKAGE_LIMITS } from 'gnome-extension-framework/runtime';
import { manifestFiles, validateWidgetManifest, type WidgetManifest } from './contract.ts';
import { compareVersionStrings } from 'gnome-extension-framework/runtime';
import { joinPath, type WidgetFileSystem } from './file-system.ts';

/** A widget version present on disk. */
export interface StoredWidget {
  readonly manifest: WidgetManifest;
  /** Directory of this version: `<root>/<id>/<version>`. */
  readonly directory: string;
}

interface StoreIndex {
  readonly version: 1;
  readonly widgets: Record<string, { readonly active: string }>;
}

const INDEX = 'index.json';
const ID = /^[a-z][a-z0-9-]{0,63}$/;
/** Versions kept per widget: the active one and the one before it, for a rollback. */
const KEPT_VERSIONS = 2;

/** Reads and validates `widget.json` in `directory`. Throws with every problem found. */
export function readManifest(fs: WidgetFileSystem, directory: string): WidgetManifest {
  const path = joinPath(directory, 'widget.json');
  const entry = fs.list(directory).find((item) => item.name === 'widget.json');
  if (!entry || entry.type !== 'file') throw new Error('widget.json est absent du dossier.');
  if (entry.size > GOS_WIDGET_PACKAGE_LIMITS.maxManifestBytes) throw new Error('widget.json depasse 1 Mio.');
  let value: unknown;
  try {
    value = JSON.parse(fs.readText(path));
  } catch (error) {
    throw new Error(`widget.json n'est pas un JSON valide : ${error instanceof Error ? error.message : String(error)}`);
  }
  const errors = validateWidgetManifest(value);
  if (errors.length > 0) throw new Error(`widget.json invalide :\n- ${errors.join('\n- ')}`);
  return value as WidgetManifest;
}

/**
 * Checks a widget folder against the import rules of g-os: valid manifest, entry, preview and CSS present,
 * only regular files and folders, at most 512 entries and 32 MiB. Returns the manifest.
 */
export function checkPackage(fs: WidgetFileSystem, directory: string): WidgetManifest {
  const manifest = readManifest(fs, directory);
  let entries = 0;
  let bytes = 0;
  const files = new Set<string>();
  const walk = (path: string, prefix: string): void => {
    for (const entry of fs.list(path)) {
      const name = prefix ? `${prefix}/${entry.name}` : entry.name;
      entries += 1;
      if (entry.type === 'directory') walk(joinPath(path, entry.name), name);
      else if (entry.type === 'file') {
        bytes += entry.size;
        files.add(name);
      } else throw new Error(`${name} : les liens symboliques et fichiers speciaux sont refuses.`);
      if (entries > GOS_WIDGET_PACKAGE_LIMITS.maxEntries) throw new Error(`Le paquet depasse ${GOS_WIDGET_PACKAGE_LIMITS.maxEntries} fichiers et dossiers.`);
      if (bytes > GOS_WIDGET_PACKAGE_LIMITS.maxTotalBytes) throw new Error('Le paquet depasse 32 Mio.');
    }
  };
  walk(directory, '');
  for (const path of manifestFiles(manifest)) {
    if (!files.has(path)) throw new Error(`« ${path} », indique dans widget.json, est absent du paquet.`);
  }
  return manifest;
}

function copyTree(fs: WidgetFileSystem, source: string, destination: string): void {
  fs.makeDirectory(destination);
  for (const entry of fs.list(source)) {
    const from = joinPath(source, entry.name);
    const to = joinPath(destination, entry.name);
    if (entry.type === 'directory') copyTree(fs, from, to);
    else if (entry.type === 'file') fs.copyFile(from, to);
  }
}

/**
 * Installed widgets, one folder per version: `<root>/<id>/<version>/`. Because each version has its own path,
 * GJS imports a new `widget.js` module after an update instead of reusing the cached one, so an update needs
 * neither a new id nor a session restart. `index.json` records the active version of each widget.
 */
export class WidgetStore {
  constructor(private readonly fs: WidgetFileSystem, readonly root: string) {}

  private readIndex(): StoreIndex {
    const path = joinPath(this.root, INDEX);
    if (!this.fs.exists(path)) return { version: 1, widgets: {} };
    const value = JSON.parse(this.fs.readText(path)) as StoreIndex;
    if (value?.version !== 1 || typeof value.widgets !== 'object') throw new Error(`${path} : format inconnu.`);
    return value;
  }

  private writeIndex(index: StoreIndex): void {
    this.fs.makeDirectory(this.root);
    this.fs.writeTextAtomic(joinPath(this.root, INDEX), `${JSON.stringify(index, null, 2)}\n`);
  }

  /** Versions on disk for `id`, oldest first. */
  versions(id: string): string[] {
    const directory = joinPath(this.root, id);
    if (!ID.test(id) || !this.fs.exists(directory)) return [];
    return this.fs.list(directory)
      .filter((entry) => entry.type === 'directory' && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort(compareVersionStrings);
  }

  /** Active version of every installed widget. Unreadable entries are reported in `errors`. */
  list(): { widgets: StoredWidget[]; errors: { id: string; message: string }[] } {
    const widgets: StoredWidget[] = [];
    const errors: { id: string; message: string }[] = [];
    let index: StoreIndex;
    try {
      index = this.readIndex();
    } catch (error) {
      return { widgets, errors: [{ id: INDEX, message: error instanceof Error ? error.message : String(error) }] };
    }
    for (const [id, { active }] of Object.entries(index.widgets)) {
      const directory = joinPath(this.root, id, active);
      try {
        const manifest = readManifest(this.fs, directory);
        if (manifest.id !== id || manifest.version !== active) throw new Error(`Le dossier ${id}/${active} contient ${manifest.id} ${manifest.version}.`);
        widgets.push({ manifest, directory });
      } catch (error) {
        errors.push({ id, message: error instanceof Error ? error.message : String(error) });
      }
    }
    return { widgets, errors };
  }

  /**
   * Copies the widget folder `source` into the store and makes it the active version. An installed version is
   * never overwritten: publish a new version instead. Older versions beyond the previous one are removed.
   */
  install(source: string): StoredWidget {
    const manifest = checkPackage(this.fs, source);
    const widgetDirectory = joinPath(this.root, manifest.id);
    const directory = joinPath(widgetDirectory, manifest.version);
    if (this.fs.exists(directory)) throw new Error(`${manifest.name} ${manifest.version} est deja installe.`);
    const staging = joinPath(widgetDirectory, `.staging-${manifest.version}`);
    this.fs.remove(staging);
    try {
      copyTree(this.fs, source, staging);
      this.fs.rename(staging, directory);
    } catch (error) {
      this.fs.remove(staging);
      throw error;
    }
    const index = this.readIndex();
    this.writeIndex({ version: 1, widgets: { ...index.widgets, [manifest.id]: { active: manifest.version } } });
    this.prune(manifest.id, manifest.version);
    return { manifest, directory };
  }

  /** Makes an installed version active again, for a rollback. */
  activate(id: string, version: string): StoredWidget {
    const directory = joinPath(this.root, id, version);
    const manifest = readManifest(this.fs, directory);
    const index = this.readIndex();
    this.writeIndex({ version: 1, widgets: { ...index.widgets, [id]: { active: version } } });
    return { manifest, directory };
  }

  /** Removes every version of `id`. Instance removal is up to the caller. */
  uninstall(id: string): void {
    if (!ID.test(id)) throw new Error(`Identifiant de widget invalide : ${id}`);
    const index = this.readIndex();
    const widgets = { ...index.widgets };
    delete widgets[id];
    this.writeIndex({ version: 1, widgets });
    this.fs.remove(joinPath(this.root, id));
  }

  private prune(id: string, active: string): void {
    const others = this.versions(id).filter((version) => version !== active);
    for (const version of others.slice(0, Math.max(0, others.length - (KEPT_VERSIONS - 1)))) {
      this.fs.remove(joinPath(this.root, id, version));
    }
  }
}
