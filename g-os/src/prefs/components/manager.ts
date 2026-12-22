import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import {categoryOf, presentCategories} from '../../widget-system/models/categories.ts';
import {stringList} from '../services/host.ts';
import {provideRowActions, type RowAction} from '../services/row-menu.ts';
import type {PrefsModel} from '../models/model.ts';
import {editInstance} from '../services/instance-dialog.ts';
import {addWidget, catalogDescription, catalogIcon, duplicateWidget, monitorsWithSaved, placementText, reorderDockWidget} from '../services/widget-manager.ts';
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
        const saved = this.all().filter(instance => instance.target === this.target()).map(instance => instance.monitor);
        return monitorsWithSaved(this.model().monitors(), saved, this.monitor.get());
    }

    monitorLabels(): Gtk.StringList {
        const monitors = this.monitors();
        return stringList(monitors.length > 0 ? monitors.map(monitor => `${monitor.name} (${monitor.id})`) : ['Aucun écran disponible']);
    }

    monitorIndex(): number {
        return Math.max(0, this.monitors().findIndex(monitor => monitor.id === this.monitor.get()));
    }

    selectMonitor(index: number): void {
        this.monitor.set(this.monitors()[index]?.id ?? null);
    }

    private selectedMonitor(): string | null {
        return this.target() === 'dock' ? '*' : this.monitors()[this.monitorIndex()]?.id ?? null;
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

    listTitle(): string {
        if (this.target() === 'dock') return 'Dans le Dock';
        const place = this.target() === 'desktop' ? 'Sur le bureau' : 'Dans la barre supérieure';
        return this.monitors().length > 1 ? `${place} — ${this.monitors()[this.monitorIndex()]?.name ?? ''}` : place;
    }

    /** The picture of a placed widget, when its package has one. */
    preview(instance: WidgetInstance): Gio.File | null {
        this.catalogRevision.get();
        const entry = this.model().entry(instance.widget);
        return entry?.manifest.preview ? this.previewFile(entry) : null;
    }

    writable(): boolean {
        return this.m().writable('widget-instances');
    }

    name(instance: WidgetInstance): string {
        this.catalogRevision.get();
        return this.model().entry(instance.widget)?.manifest.name ?? instance.widget;
    }

    placement(instance: WidgetInstance): string {
        return placementText(instance, this.target());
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
        reorderDockWidget(this.model(), this.m(), new Set(this.instances().map(value => value.id)), instance, direction);
    }

    /**
     * The key of the "⋯" menu of a row, which registers the row's actions. They are read when the menu opens, from the
     * widget as it is then, so the lock and the foreground labels are never stale.
     */
    rowKey(instance: WidgetInstance): string {
        return provideRowActions(`widget-row-${instance.id}`, this.actionsOf(instance));
    }

    private actionsOf(instance: WidgetInstance): () => RowAction[] {
        return () => {
            const current = this.all().find(value => value.id === instance.id) ?? instance;
            const actions: RowAction[] = [
                {label: current.locked ? 'Déverrouiller' : 'Verrouiller', run: () => this.toggleLock(current)},
            ];
            if (this.target() === 'desktop')
                actions.push({label: current.foreground ? 'Retirer du premier plan' : 'Mettre au premier plan', run: () => this.toggleForeground(current)});
            else
                actions.push({label: 'Déplacer avant', run: () => this.reorder(current, -1)}, {label: 'Déplacer après', run: () => this.reorder(current, 1)});
            actions.push({label: 'Dupliquer', run: () => this.duplicate(current), separator: true});
            actions.push({label: 'Retirer', run: () => this.remove(current)});
            return actions;
        };
    }

    edit(instance: WidgetInstance): void {
        editInstance(this.m(), this.model(), this.target(), this.monitors(), instance);
    }

    duplicate(instance: WidgetInstance): void {
        if (!duplicateWidget(this.model(), instance))
            this.notify()('Pas de zone libre sur cet écran');
    }

    remove(instance: WidgetInstance): void {
        this.model().write(this.model().instances().filter(value => value.id !== instance.id));
    }

    /** The widgets that can be added here, by category. */
    catalog(): {title: string; entries: CatalogEntry[]}[] {
        this.catalogRevision.get();
        const entries = [...this.model().catalog.entries.values()].filter(entry => entry.manifest.targets.includes(this.target()));
        return presentCategories(entries.map(entry => categoryOf(entry.manifest.category)))
            .map(title => ({title, entries: entries.filter(entry => categoryOf(entry.manifest.category) === title)}));
    }

    description(entry: CatalogEntry): string {
        return catalogDescription(entry);
    }

    previewFile(entry: CatalogEntry): Gio.File {
        return Gio.File.new_for_path(`${entry.directory}/${entry.manifest.preview}`);
    }

    previewIcon(entry: CatalogEntry): string {
        return catalogIcon(entry);
    }

    canAdd(): boolean {
        const monitors = this.model().monitors();
        this.m().s['widget-monitors'];
        return this.writable() && monitors.length > 0 && (this.target() === 'dock' || monitors.some(monitor => monitor.id === this.selectedMonitor()));
    }

    add(entry: CatalogEntry): void {
        const added = addWidget(this.model(), entry, this.target(), this.selectedMonitor() ?? '*');
        this.notify()(added ? `Widget ajouté : ${entry.manifest.name}` : 'Pas de zone libre sur cet écran');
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
