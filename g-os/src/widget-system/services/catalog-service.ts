import GLib from 'gi://GLib';
import St from 'gi://St';
import Gio from 'gi://Gio';
import { ResourceScope, signal, type GosWidgetRawContext, type GosWidgetResult, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { ExtensionInfo } from '../../core/services/tokens.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { buildCatalog, type Catalog, type CatalogEntry } from '../models/catalog.ts';
import { GioFileSystem } from './gio-file-system.ts';
import { joinPath } from '../models/file-system.ts';
import { WidgetStore } from '../models/store.ts';
import { bundledWidgetRoot, userWidgetRoot } from './paths.ts';
import type { WidgetInstancesService } from './instances-service.ts';
import { createSimpleWidget } from '../models/simple-widget.ts';
import { resolveFrameworkMarkers, usesFrameworkMarkers } from '../models/framework-markers.ts';

export type CreateWidget = (context: GosWidgetRawContext & Record<string, any>) => GosWidgetResult;

export { userWidgetRoot } from './paths.ts';

/**
 * The widget catalog: bundled and user widgets, highest compatible version of each id, and their `create`
 * function for each format (JavaScript module, Widget Simple). The catalog is read again when the
 * preferences bump `widget-catalog-revision` after an import or an uninstall.
 */
export class WidgetCatalogService implements Service {
  readonly fs = new GioFileSystem();
  readonly userStore = new WidgetStore(this.fs, userWidgetRoot());
  private readonly bundledStore: WidgetStore;
  private readonly current = signal<Catalog>({ entries: new Map(), errors: [] });
  /** Incremented each time a JavaScript module finishes loading, so surfaces can create pending views. */
  private readonly loadedSignal = signal(0);
  private readonly creators = new Map<string, CreateWidget>();
  private readonly styles = new Map<string, () => void>();
  private readonly scope = new ResourceScope();
  private readonly extensionPath: string;
  private generation = 0;
  private loads = 0;
  readonly catalog: ReadonlySignal<Catalog> = this.current;
  readonly loaded: ReadonlySignal<number> = this.loadedSignal;

  constructor(extension: ExtensionInfo, private readonly settings: SettingsService, private readonly instances: WidgetInstancesService) {
    this.extensionPath = extension.path;
    this.bundledStore = new WidgetStore(this.fs, bundledWidgetRoot(extension.path));
  }

  start(): void {
    this.reload();
    this.settings.watch(['widget-catalog-revision'], () => this.reload(), this.scope);
  }

  stop(): void {
    this.generation++;
    this.scope.dispose();
    for (const unload of this.styles.values()) unload();
    this.styles.clear();
    this.creators.clear();
  }

  entry(id: string): CatalogEntry | undefined {
    return this.current.get().entries.get(id);
  }

  /** The create function of a widget, or undefined while its JavaScript module is still loading. */
  creator(id: string): CreateWidget | undefined {
    return this.creators.get(id);
  }

  reload(): void {
    const generation = ++this.generation;
    const catalog = buildCatalog([{ origin: 'bundled', store: this.bundledStore }, { origin: 'user', store: this.userStore }]);
    this.creators.clear();
    this.instances.clearErrors();
    for (const error of catalog.errors) this.instances.report(error.id, error.message);
    for (const entry of catalog.entries.values()) {
      try {
        this.register(entry, generation);
      } catch (error) {
        this.instances.report(entry.manifest.id, error);
      }
    }
    this.syncStyles(catalog);
    this.current.set(catalog);
  }

  private register(entry: CatalogEntry, generation: number): void {
    const { manifest, directory } = entry;
    if (manifest.language === 'simple') {
      this.creators.set(manifest.id, (context) => createSimpleWidget(manifest as any, context as any) as unknown as GosWidgetResult);
    } else {
      this.importModule(joinPath(directory, manifest.entry!)).then((module) => {
        if (generation !== this.generation) return;
        if (typeof module.create !== 'function') throw new Error('widget.js doit exporter create(context).');
        this.creators.set(manifest.id, module.create);
        this.loadedSignal.set(this.loadedSignal.get() + 1);
      }).catch((error) => {
        if (generation === this.generation) this.instances.report(manifest.id, error);
      });
    }
  }

  /**
   * Imports a widget module. A module that imports the framework by its marker (`gef:runtime`, `gef:ui`) is copied
   * with the URI of g-os's shared framework in place of the marker, so the widget and g-os use one copy of it.
   * The copy goes to the user cache, under a name unique to this load (a module is cached by its URI).
   */
  private importModule(path: string): Promise<any> {
    const source = this.fs.readText(path);
    if (!usesFrameworkMarkers(source))
      return import(this.fs.uri(path));
    const folder = joinPath(GLib.get_user_cache_dir(), 'g-os-2', 'widget-modules');
    this.fs.makeDirectory(folder);
    const copy = joinPath(folder, `${++this.loads}-${GLib.uuid_string_random()}.js`);
    const resolved = resolveFrameworkMarkers(source, (name) => this.fs.uri(joinPath(this.extensionPath, 'gef', `${name}.js`)));
    this.fs.writeTextAtomic(copy, resolved);
    return import(this.fs.uri(copy));
  }

  /** One stylesheet per widget id, the one of the version in use. */
  private syncStyles(catalog: Catalog): void {
    const theme = St.ThemeContext.get_for_stage(global.stage as any).get_theme();
    const wanted = new Set<string>();
    for (const entry of catalog.entries.values()) {
      if (entry.manifest.css) wanted.add(this.fs.uri(joinPath(entry.directory, entry.manifest.css)));
    }
    for (const [uri, unload] of this.styles) {
      if (!wanted.has(uri)) {
        unload();
        this.styles.delete(uri);
      }
    }
    for (const uri of wanted) {
      if (this.styles.has(uri)) continue;
      const file = Gio.File.new_for_uri(uri);
      theme.load_stylesheet(file);
      this.styles.set(uri, () => theme.unload_stylesheet(file));
    }
  }
}
