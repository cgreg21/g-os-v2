import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import {stackOf} from '../../widget-system/models/stacks.ts';
import {stringList} from '../services/host.ts';
import {provideRowActions, type RowAction} from '../services/row-menu.ts';
import type {PrefsModel} from '../models/model.ts';
import {editInstance} from '../services/instance-dialog.ts';
import {openCatalog} from '../services/catalog-dialog.ts';
import {duplicateWidget, leaveStack, monitorsWithSaved, placementText, previewFile, removeWidget, reorderDockWidget} from '../services/widget-manager.ts';
import type {Monitor, Target} from '../models/widget-manager-model.ts';

const TITLES: Record<Target, string> = {desktop: 'Bureau', dock: 'Dock', topbar: 'Barre supérieure'};
const PLACES: Record<Target, string> = {desktop: 'Sur le bureau', dock: 'Dans le Dock', topbar: 'Dans la barre supérieure'};

/** The section of a surface in the widgets page: the widgets placed on it, by screen, and the errors reported by the Shell. */
@Component({selector: 'g-os-widget-list', templateUrl: './widget-list.gtpl'})
export class WidgetList {
    readonly m = input.required<PrefsModel>();
    readonly target = input.required<Target>();
    private readonly monitor = signal<string | null>(null);

    title(): string {
        return TITLES[this.target()];
    }

    /** Shows a screen, then the configuration of one of its widgets. Called when the Shell asks for it. */
    open(monitor: string | null, instanceId: string | null): void {
        if (monitor && this.target() !== 'dock') this.monitor.set(monitor);
        const instance = this.all().find(({id}) => id === instanceId);
        if (instance) this.edit(instance);
    }

    /** Live monitors, plus the disconnected ones that still hold desktop widgets. */
    monitors(): Monitor[] {
        this.m().s['widget-monitors'];
        const saved = this.all().filter(instance => instance.target === this.target()).map(instance => instance.monitor);
        return monitorsWithSaved(this.m().widgets.monitors(), saved, this.monitor.get());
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
        return this.m().widgets.instances();
    }

    instances(): WidgetInstance[] {
        const monitor = this.selectedMonitor();
        return this.all().filter(instance => instance.target === this.target() && (this.target() === 'dock' || instance.monitor === monitor));
    }

    listTitle(): string {
        const place = PLACES[this.target()];
        return this.target() !== 'dock' && this.monitors().length > 1 ? `${place} — ${this.monitors()[this.monitorIndex()]?.name ?? ''}` : place;
    }

    /** The picture of a placed widget, when its package has one. */
    preview(instance: WidgetInstance): Gio.File | null {
        const entry = this.m().widgets.entry(instance.widget);
        return entry?.manifest.preview ? previewFile(entry) : null;
    }

    emptyText(): string {
        return this.target() === 'dock' ? 'Le Dock n’a pas encore de widget.' : 'Rien sur cet écran pour l’instant.';
    }

    writable(): boolean {
        return this.m().writable('widget-instances');
    }

    name(instance: WidgetInstance): string {
        return this.m().widgets.entry(instance.widget)?.manifest.name ?? instance.widget;
    }

    placement(instance: WidgetInstance): string {
        return placementText(this.m().widgets.placed(instance), this.target(), this.stackSize(instance));
    }

    private stackSize(instance: WidgetInstance): number {
        return stackOf(this.all(), instance.id).length;
    }

    /** Tells how to make a stack: it is done on the desktop. */
    hint(): string {
        return this.target() === 'desktop' && this.instances().length > 1
            ? 'Pour empiler deux widgets, modifiez la disposition du bureau et déposez l’un au centre de l’autre. La molette passe ensuite de l’un à l’autre.' : '';
    }

    setEnabled(instance: WidgetInstance, enabled: boolean): void {
        if (enabled !== instance.enabled)
            this.m().widgets.update(instance.id, {enabled});
    }

    toggleLock(instance: WidgetInstance): void {
        this.m().widgets.update(instance.id, {locked: !instance.locked});
    }

    toggleForeground(instance: WidgetInstance): void {
        this.m().widgets.update(instance.id, {foreground: !instance.foreground});
    }

    /** Moves a Dock widget before or after its neighbour (and in the Dock order). */
    reorder(instance: WidgetInstance, direction: number): void {
        reorderDockWidget(this.m().widgets, this.m(), new Set(this.instances().map(value => value.id)), instance, direction);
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
            if (this.stackSize(current) > 1)
                actions.push({label: 'Retirer de la pile', run: () => leaveStack(this.m().widgets, current)});
            if (this.target() === 'desktop')
                actions.push({label: current.foreground ? 'Retirer du premier plan' : 'Mettre au premier plan', run: () => this.toggleForeground(current)});
            else
                actions.push({label: 'Déplacer avant', run: () => this.reorder(current, -1)}, {label: 'Déplacer après', run: () => this.reorder(current, 1)});
            actions.push({label: 'Dupliquer', run: () => this.duplicate(current), separator: true});
            return actions;
        };
    }

    edit(instance: WidgetInstance): void {
        editInstance(this.m(), this.m().widgets, this.target(), this.monitors(), instance);
    }

    duplicate(instance: WidgetInstance): void {
        if (!duplicateWidget(this.m().widgets, instance))
            this.m().notify('Pas de zone libre sur cet écran');
    }

    remove(instance: WidgetInstance): void {
        const name = this.name(instance);
        const undo = removeWidget(this.m().widgets, instance);
        this.m().notify(`Widget supprimé : ${name}`, undo);
    }

    add(): void {
        const monitor = this.selectedMonitor();
        if (monitor) openCatalog(this.m(), this.target(), monitor);
        else this.m().notify('Aucun écran disponible');
    }

    errors(): [string, string][] {
        this.m().s['widget-errors'];
        return this.m().widgets.errors();
    }
}
