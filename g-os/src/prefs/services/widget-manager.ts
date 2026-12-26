import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {duplicateWidgetInstance, nextWidgetGridCell, type FreeCell} from '../../widget-system/models/free-cell.ts';
import {readWidgetState, widgetMinimumSize, writeWidgetState, type WidgetInstance} from '../../widget-system/models/instances.ts';
import {unstack} from '../../widget-system/models/stacks.ts';
import {newDockSize} from '../../widget-system/models/contract.ts';
import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
export {monitorsWithSaved, placementText, catalogDescription, catalogIcon} from '../models/widget-manager-text.ts';
import type {Target, WidgetManagerModel} from '../models/widget-manager-model.ts';
import type {PrefsModel} from '../models/model.ts';

/**
 * Moves a Dock widget one place up (-1) or down (1) among the shown Dock widgets, and saves the Dock order.
 * Does nothing at the edge of the list.
 */
export function reorderDockWidget(model: WidgetManagerModel, m: PrefsModel, shown: Set<string>, instance: WidgetInstance, direction: number): void {
    const values = model.instances();
    const indices = values.map((value, index) => shown.has(value.id) ? index : -1).filter(index => index >= 0);
    const position = indices.findIndex(index => values[index].id === instance.id);
    const neighbor = indices[position + direction];
    if (neighbor === undefined)
        return;
    [values[indices[position]], values[neighbor]] = [values[neighbor], values[indices[position]]];
    const keys = values.filter(value => value.target === 'dock').map(value => `widget-instance:${value.id}`);
    if (m.writable('dock-item-order'))
        m.s['dock-item-order'] = [...(m.s['dock-item-order'] as string[]).filter(key => !keys.includes(key)), ...keys];
    model.write(values);
}

/** The picture of a package that has one. */
export function previewFile(entry: CatalogEntry): Gio.File {
    return Gio.File.new_for_path(`${entry.directory}/${entry.manifest.preview}`);
}

/** Removes a widget and what it stored (the text of a note…). Returns what puts both back. */
export function removeWidget(model: WidgetManagerModel, instance: WidgetInstance): () => void {
    const {settings} = model;
    const stored = readWidgetState(settings.get_string('widget-state'), instance.id);
    const index = model.instances().findIndex(value => value.id === instance.id);
    model.write(model.instances().filter(value => value.id !== instance.id));
    return () => {
        const values = model.instances();
        if (values.some(value => value.id === instance.id)) return;
        // The state first: the widget reads it when it comes back.
        if (Object.keys(stored).length > 0 && settings.is_writable('widget-state'))
            settings.set_string('widget-state', writeWidgetState(settings.get_string('widget-state'), instance.id, stored));
        model.write([...values.slice(0, index), instance, ...values.slice(index)]);
    };
}

/** Takes a desktop widget out of its stack, to a free cell of its screen when there is one. */
export function leaveStack(model: WidgetManagerModel, instance: WidgetInstance): void {
    model.write(unstack(model.instances(), instance.id, freeCell(model, instance)));
}

/** The next free cell for a widget on its screen; null when the screen is full or not connected. */
function freeCell(model: WidgetManagerModel, {monitor: id, columns, rows}: WidgetInstance): FreeCell | null {
    const monitor = model.monitors().find(value => value.id === id);
    const area = monitor?.workArea ?? monitor;
    return area?.width && area.height ? nextWidgetGridCell(model.instances(), id, columns, rows, model.grid(), area.width, area.height) : null;
}

/** Copies a widget into a free cell of its screen. Returns false when the screen has no free cell. */
export function duplicateWidget(model: WidgetManagerModel, instance: WidgetInstance): boolean {
    const copy = duplicateWidgetInstance(instance, model.instances(), model.monitors() as any, model.grid(), GLib.uuid_string_random());
    if (!copy)
        return false;
    model.write([...model.instances(), copy]);
    return true;
}

/**
 * Adds a catalog widget to a target and monitor: on the desktop it takes the next free cell of the screen, in the
 * Dock it is appended. Returns false when the screen has no free cell.
 */
export function addWidget(model: WidgetManagerModel, entry: CatalogEntry, target: Target, monitorId: string): boolean {
    const {manifest} = entry;
    let instance = widgetMinimumSize({id: GLib.uuid_string_random(), widget: manifest.id, target, monitor: monitorId,
        column: 1, row: 2, columns: manifest.size?.columns ?? 7, rows: manifest.size?.rows ?? 4,
        locked: false, foreground: false, enabled: true, dockSize: newDockSize(manifest), config: {}}, manifest.minimum, model.grid());
    if (target === 'desktop') {
        const cell = freeCell(model, instance);
        if (!cell)
            return false;
        instance = {...instance, ...cell};
    }
    model.write([...model.instances(), instance]);
    return true;
}
