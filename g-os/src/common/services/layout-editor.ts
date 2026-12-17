import type Gio from 'gi://Gio';
import type GLib from 'gi://GLib';
import type {TaskScheduler} from 'gnome-extension-framework/runtime';

const LAYOUT_KEYS = ['panel-layout', 'panel-collapse-items', 'panel-collapsed', 'dock-item-order',
    'dock-folders', 'desktop-icons-layout', 'widget-instances'] as const;
const WIDGET_LAYOUT_FIELDS = ['id', 'widget', 'target', 'monitor', 'column', 'row', 'columns', 'rows',
    'locked', 'foreground', 'enabled', 'dockSize'] as const;
type Snapshot = Map<string, GLib.Variant>;
type WidgetRecord = Record<string, unknown> & {id: string};

function widgets(value: GLib.Variant): WidgetRecord[] {
    const values: unknown = JSON.parse(value.deep_unpack() as string);
    if (!Array.isArray(values) || values.some(item => !item || typeof item !== 'object' ||
        typeof item.id !== 'string'))
        throw new Error('Disposition des widgets invalide');
    return values;
}

function widgetLayout(value: GLib.Variant): string {
    return JSON.stringify(widgets(value).map(item =>
        WIDGET_LAYOUT_FIELDS.map(field => item[field])));
}

function equal(key: string, first: GLib.Variant, second: GLib.Variant): boolean {
    return key === 'widget-instances' ? widgetLayout(first) === widgetLayout(second) : first.equal(second);
}

/** Session-local layout undo writes settings without reverting widget configuration. */
export class LayoutEditor {
    private current: Snapshot;
    private previous: Snapshot | null = null;
    private readonly listeners = new Set<() => void>();
    private readonly signal: number;
    private restoring = false;
    private dirty = false;
    private disposed = false;
    private active = false;

    constructor(private readonly settings: Gio.Settings, private readonly tasks: TaskScheduler,
        private readonly createWriter: () => Gio.Settings,
        private readonly stringVariant: (value: string) => GLib.Variant,
        private readonly onRestored: () => void) {
        this.current = this.capture();
        this.signal = settings.connect('changed', (_settings, key: string) => {
            if (this.disposed || this.restoring || !this.current.has(key))
                return;
            this.dirty = true;
            tasks.idle('layout-history', () => this.flush());
        });
    }

    get editing(): boolean {
        return this.active;
    }

    setEditing(editing: boolean): void {
        if (this.disposed || this.active === editing)
            return;
        this.active = editing;
        this.changed();
    }

    get canUndo(): boolean {
        return !this.disposed && this.previous !== null;
    }

    subscribe(callback: () => void): () => void {
        if (this.disposed)
            return () => {};
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    undo(): void {
        if (this.disposed)
            return;
        this.tasks.cancel('layout-history');
        this.flush();
        if (!this.previous)
            return;
        const values = new Map(this.previous);
        for (const [key, value] of values) {
            if (!this.settings.is_writable(key))
                throw new Error(`Le réglage ${key} est verrouillé`);
            if (key === 'widget-instances') {
                const latest = new Map(widgets(this.settings.get_value(key)).map(item => [item.id, item]));
                values.set(key, this.stringVariant(JSON.stringify(widgets(value).map(item => {
                    const current = latest.get(item.id);
                    if (!current)
                        return item;
                    const merged = {...current};
                    for (const field of WIDGET_LAYOUT_FIELDS) {
                        if (field === 'id')
                            continue;
                        if (Object.hasOwn(item, field))
                            merged[field] = item[field];
                        else
                            delete merged[field];
                    }
                    return merged;
                }))));
            }
        }
        const writer = this.createWriter();
        writer.delay();
        this.restoring = true;
        try {
            for (const [key, value] of values) {
                if (!writer.set_value(key, value))
                    throw new Error(`Impossible de restaurer ${key}`);
            }
            writer.apply();
            this.current = this.capture();
            this.previous = null;
            this.dirty = false;
        } catch (error) {
            writer.revert();
            throw error;
        } finally {
            this.restoring = false;
        }
        this.onRestored();
        this.changed();
    }

    destroy(): void {
        if (this.disposed)
            return;
        this.disposed = true;
        this.tasks.destroy();
        this.settings.disconnect(this.signal);
        this.previous = null;
        this.listeners.clear();
    }

    private capture(): Snapshot {
        return new Map(LAYOUT_KEYS.map(key => [key, this.settings.get_value(key)]));
    }

    private flush(): void {
        if (!this.dirty || this.disposed)
            return;
        const next = this.capture();
        const identities = (snapshot: Snapshot) =>
            JSON.stringify(widgets(snapshot.get('widget-instances')!).map(item => item.id).sort());
        if (identities(this.current) !== identities(next)) {
            this.current = next;
            this.dirty = false;
            this.previous = null;
            this.changed();
            return;
        }
        const changes: Snapshot = new Map();
        for (const [key, value] of this.current) {
            if (!equal(key, value, next.get(key)!))
                changes.set(key, value);
        }
        this.current = next;
        this.dirty = false;
        if (changes.size) {
            this.previous = changes;
            this.changed();
        }
    }

    private changed(): void {
        for (const callback of [...this.listeners]) {
            if (!this.disposed)
                callback();
        }
    }
}
