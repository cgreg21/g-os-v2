import type Gio from 'gi://Gio';
import {signal} from 'gnome-extension-framework/runtime';
import {buildCatalog, type Catalog, type CatalogEntry} from '../../widget-system/models/catalog.ts';
import {withCollections} from '../../widget-system/models/collections.ts';
import {GioFileSystem} from '../../widget-system/services/gio-file-system.ts';
import {WidgetStore} from '../../widget-system/models/store.ts';
import {bundledWidgetRoot, collectionRoots, userWidgetRoot} from '../../widget-system/services/paths.ts';
import {readWidgetInstances, removeWidgetState, widgetMinimumSize, type Area, type WidgetInstance} from '../../widget-system/models/instances.ts';
import {placedOn} from '../../widget-system/models/equivalent-place.ts';
import {updateInstance} from '../../widget-system/models/stacks.ts';

export type Target = 'desktop' | 'dock' | 'topbar';
export interface Monitor {
    id: string;
    name: string;
    width?: number;
    height?: number;
    workArea?: Area;
}

function readJSON<T>(text: string, fallback: T): T {
    try { return JSON.parse(text) as T; } catch { return fallback; }
}

/**
 * What the widgets page reads and writes: the catalog (bundled and user widgets, as the Shell builds it),
 * the instances, the monitors published by the Shell, and the user store for imports and uninstalls.
 */
export class WidgetManagerModel {
    readonly userStore = new WidgetStore(new GioFileSystem(), userWidgetRoot());
    private readonly bundledStore: WidgetStore;
    /** What the templates read: they follow the imports, the uninstalls and the changes of the Shell. */
    private readonly current = signal<Catalog>({entries: new Map(), errors: []});

    constructor(readonly settings: Gio.Settings, extensionPath: string) {
        this.bundledStore = new WidgetStore(new GioFileSystem(), bundledWidgetRoot(extensionPath));
        this.reload();
    }

    reload(): void {
        const packages = buildCatalog([{origin: 'bundled', store: this.bundledStore}, {origin: 'user', store: this.userStore}]);
        this.current.set(withCollections(packages, new GioFileSystem(), collectionRoots()));
    }

    /** Tells the Shell to read the catalog again. */
    catalogChanged(): void {
        this.reload();
        this.settings.set_int('widget-catalog-revision', this.settings.get_int('widget-catalog-revision') + 1);
    }

    all(): CatalogEntry[] {
        return [...this.current.get().entries.values()];
    }

    entry(id: string): CatalogEntry | undefined {
        return this.current.get().entries.get(id);
    }

    monitors(): Monitor[] {
        return readJSON<Monitor[]>(this.settings.get_string('widget-monitors'), []);
    }

    grid(): number {
        return this.settings.get_int('widget-grid-size');
    }

    writable(): boolean {
        return this.settings.is_writable('widget-instances');
    }

    instances(): WidgetInstance[] {
        return readWidgetInstances(this.settings.get_string('widget-instances'))
            .map(instance => widgetMinimumSize(instance, this.entry(instance.widget)?.manifest.minimum, this.grid()));
    }

    /** A desktop widget as it is on the present work area of its screen; as it is stored when the screen is not there. */
    placed(instance: WidgetInstance): WidgetInstance {
        const monitor = this.monitors().find(({id}) => id === instance.monitor);
        const area = monitor?.workArea ?? monitor;
        if (instance.target !== 'desktop' || !area?.width || !area.height)
            return instance;
        const there = this.instances().filter(one => one.target === 'desktop' && one.monitor === instance.monitor && (one.enabled || one.id === instance.id));
        return placedOn(there, {width: area.width, height: area.height}, this.grid()).get(instance.id) ?? instance;
    }

    /** Saves the instances and forgets the state of the removed ones. */
    write(values: WidgetInstance[]): void {
        if (!this.writable())
            return;
        const removed = this.instances().filter(instance => !values.some(value => value.id === instance.id));
        this.settings.set_string('widget-instances', JSON.stringify(values));
        if (removed.length === 0 || !this.settings.is_writable('widget-state'))
            return;
        let state = this.settings.get_string('widget-state');
        for (const instance of removed)
            state = removeWidgetState(state, instance.id) ?? state;
        this.settings.set_string('widget-state', state);
    }

    update(id: string, changes: Partial<WidgetInstance>): void {
        this.write(updateInstance(this.instances(), id, changes));
    }

    /** Errors to show: catalog problems and widgets that failed in the Shell. */
    errors(): [string, string][] {
        const failures: Record<string, string> = {...readJSON(this.settings.get_string('widget-errors'), {})};
        for (const error of this.current.get().errors)
            failures[error.id] = error.message;
        return Object.entries(failures).map(([id, message]) => [id, String(message)]);
    }
}
