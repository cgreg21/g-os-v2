import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {Monitor, Target} from './widget-manager-model.ts';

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
