import GLib from 'gi://GLib';
import {duplicateWidgetInstance, nextWidgetGridCell, widgetMinimumSize, type WidgetInstance} from '../../widget-system/models/instances.ts';
import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';
import type {PrefsModel} from '../models/model.ts';

/** The live monitors, plus the disconnected ones that still hold desktop widgets (and the selected one). */
export function monitorsWithSaved(live: Monitor[], saved: string[], selected: string | null): Monitor[] {
    const monitors = [...live];
    for (const id of selected ? [...saved, selected] : saved) {
        if (!monitors.some(monitor => monitor.id === id))
            monitors.push({id, name: `${id} (deconnecte)`});
    }
    return monitors;
}

/** Where a widget sits: its cell and size on a desktop, or its Dock size. */
export function placementText(instance: WidgetInstance, target: Target): string {
    if (target === 'desktop')
        return `Colonne ${instance.column}, ligne ${instance.row} - ${instance.columns}x${instance.rows}`;
    return instance.dockSize === 1 ? '1x1' : 'Large';
}

/** The description of a catalog entry, with its version, and whether the user imported it. */
export function catalogDescription(entry: CatalogEntry): string {
    return `${entry.manifest.description ?? ''} — ${entry.manifest.version}${entry.origin === 'user' ? ' (importe)' : ''}`;
}

/** The theme icon of a catalog entry, without its symbolic suffix. */
export function catalogIcon(entry: CatalogEntry): string {
    return (entry.manifest.icon || 'applications-utilities').replace(/-symbolic$/, '');
}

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
        locked: false, foreground: false, enabled: true, dockSize: 0, config: {}}, manifest.minimum, model.grid());
    if (target === 'desktop') {
        const monitor = model.monitors().find(value => value.id === instance.monitor);
        const area = monitor?.workArea ?? monitor;
        const cell = area?.width && area.height
            ? nextWidgetGridCell(model.instances(), instance.monitor, instance.columns, instance.rows, model.grid(), area.width, area.height)
            : null;
        if (!cell)
            return false;
        instance = {...instance, ...cell};
    }
    model.write([...model.instances(), instance]);
    return true;
}
