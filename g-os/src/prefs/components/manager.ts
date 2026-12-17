import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {duplicateWidgetInstance, nextWidgetGridCell, widgetMinimumSize, type WidgetInstance} from '../../widget-system/models/instances.ts';
import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import {stringList} from '../services/host.ts';
import type {PrefsModel} from '../models/model.ts';
import {editInstance} from './instance-editor.ts';
import {uninstallWidget} from '../services/widget-import.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';

/**
 * The widget manager: the widgets placed on a screen (or in the Dock), the catalog to add more and the
 * errors reported by the Shell. The dialog around it (manager-dialog.ts) imports packages.
 */
@Component({selector: 'g-os-widget-manager', templateUrl: './manager.gtpl'})
export class WidgetManager {
    readonly m = input.required<PrefsModel>();
    readonly model = input.required<WidgetManagerModel>();
    readonly target = input.required<Target>();
    readonly requestedMonitor = input<string | null>(null);
    readonly notify = input.required<(message: string) => void>();
    /** Bumped when the catalog is read again (imports, uninstalls, Shell changes). */
    readonly catalogRevision = signal(0);
    private readonly monitor = signal<string | null>(null);

    onInit(): void {
        this.monitor.set(this.requestedMonitor());
    }

    reload(): void {
        this.model().reload();
        this.catalogRevision.set(this.catalogRevision.get() + 1);
    }

    /** Live monitors, plus the disconnected ones that still hold desktop widgets. */
    monitors(): Monitor[] {
        this.m().s['widget-monitors'];
        const monitors = this.model().monitors();
        const selected = this.monitor.get();
        const saved = this.all().filter(instance => instance.target === 'desktop').map(instance => instance.monitor);
        for (const id of selected ? [...saved, selected] : saved) {
            if (!monitors.some(monitor => monitor.id === id))
                monitors.push({id, name: `${id} (deconnecte)`});
        }
        return monitors;
    }

    monitorLabels(): Gtk.StringList {
        const monitors = this.monitors();
        return stringList(monitors.length > 0 ? monitors.map(monitor => `${monitor.name} (${monitor.id})`) : ['Aucun ecran disponible']);
    }

    monitorIndex(): number {
        return Math.max(0, this.monitors().findIndex(monitor => monitor.id === this.monitor.get()));
    }

    selectMonitor(index: number): void {
        this.monitor.set(this.monitors()[index]?.id ?? null);
    }

    private selectedMonitor(): string | null {
        return this.target() === 'desktop' ? this.monitors()[this.monitorIndex()]?.id ?? null : '*';
    }

    private all(): WidgetInstance[] {
        this.m().s['widget-instances'];
        this.catalogRevision.get();
        return this.model().instances();
    }

    instances(): WidgetInstance[] {
        const monitor = this.selectedMonitor();
        return this.all().filter(instance => instance.target === this.target() && (this.target() === 'dock' || instance.monitor === monitor));
    }

    writable(): boolean {
        return this.m().writable('widget-instances');
    }

    name(instance: WidgetInstance): string {
        this.catalogRevision.get();
        return this.model().entry(instance.widget)?.manifest.name ?? instance.widget;
    }

    placement(instance: WidgetInstance): string {
        if (this.target() === 'desktop')
            return `Colonne ${instance.column}, ligne ${instance.row} - ${instance.columns}x${instance.rows}`;
        return instance.dockSize === 1 ? '1x1' : 'Large';
    }

    setEnabled(instance: WidgetInstance, enabled: boolean): void {
        if (enabled !== instance.enabled)
            this.model().update(instance.id, {enabled});
    }

    toggleLock(instance: WidgetInstance): void {
        this.model().update(instance.id, {locked: !instance.locked});
    }

    toggleForeground(instance: WidgetInstance): void {
        this.model().update(instance.id, {foreground: !instance.foreground});
    }

    /** Moves a Dock widget before or after its neighbour (and in the Dock order). */
    reorder(instance: WidgetInstance, direction: number): void {
        const values = this.model().instances();
        const shown = new Set(this.instances().map(value => value.id));
        const indices = values.map((value, index) => shown.has(value.id) ? index : -1).filter(index => index >= 0);
        const position = indices.findIndex(index => values[index].id === instance.id);
        const neighbor = indices[position + direction];
        if (neighbor === undefined)
            return;
        [values[indices[position]], values[neighbor]] = [values[neighbor], values[indices[position]]];
        const keys = values.filter(value => value.target === 'dock').map(value => `widget-instance:${value.id}`);
        if (this.m().writable('dock-item-order'))
            this.m().s['dock-item-order'] = [...(this.m().s['dock-item-order'] as string[]).filter(key => !keys.includes(key)), ...keys];
        this.model().write(values);
    }

    edit(instance: WidgetInstance): void {
        editInstance(this.m(), this.model(), this.target(), this.monitors(), instance);
    }

    duplicate(instance: WidgetInstance): void {
        const copy = duplicateWidgetInstance(instance, this.model().instances(), this.model().monitors() as any, this.model().grid(), GLib.uuid_string_random());
        if (copy)
            this.model().write([...this.model().instances(), copy]);
        else
            this.notify()('Pas de zone libre sur cet ecran');
    }

    remove(instance: WidgetInstance): void {
        this.model().write(this.model().instances().filter(value => value.id !== instance.id));
    }

    catalog(): CatalogEntry[] {
        this.catalogRevision.get();
        return [...this.model().catalog.entries.values()].filter(entry => entry.manifest.targets.includes(this.target()));
    }

    description(entry: CatalogEntry): string {
        return `${entry.manifest.description ?? ''} — ${entry.manifest.version}${entry.origin === 'user' ? ' (importe)' : ''}`;
    }

    previewFile(entry: CatalogEntry): Gio.File {
        return Gio.File.new_for_path(`${entry.directory}/${entry.manifest.preview}`);
    }

    previewIcon(entry: CatalogEntry): string {
        return (entry.manifest.icon || 'applications-utilities').replace(/-symbolic$/, '');
    }

    canAdd(): boolean {
        const monitors = this.model().monitors();
        this.m().s['widget-monitors'];
        return this.writable() && monitors.length > 0 && (this.target() === 'dock' || monitors.some(monitor => monitor.id === this.selectedMonitor()));
    }

    add(entry: CatalogEntry): void {
        const {manifest} = entry;
        let instance = widgetMinimumSize({id: GLib.uuid_string_random(), widget: manifest.id, target: this.target(),
            monitor: this.selectedMonitor() ?? '*', column: 1, row: 2, columns: manifest.size?.columns ?? 7, rows: manifest.size?.rows ?? 4,
            locked: false, foreground: false, enabled: true, dockSize: 0, config: {}}, manifest.minimum, this.model().grid());
        if (this.target() === 'desktop') {
            const monitor = this.model().monitors().find(value => value.id === instance.monitor);
            const area = monitor?.workArea ?? monitor;
            const cell = area?.width && area.height
                ? nextWidgetGridCell(this.model().instances(), instance.monitor, instance.columns, instance.rows, this.model().grid(), area.width, area.height)
                : null;
            if (!cell) {
                this.notify()('Pas de zone libre sur cet ecran');
                return;
            }
            instance = {...instance, ...cell};
        }
        this.model().write([...this.model().instances(), instance]);
    }

    uninstall(entry: CatalogEntry): void {
        uninstallWidget(this.m().window, this.model(), entry, this.notify(), () => this.reload());
    }

    errors(): [string, string][] {
        this.m().s['widget-errors'];
        this.catalogRevision.get();
        return this.model().errors();
    }
}
