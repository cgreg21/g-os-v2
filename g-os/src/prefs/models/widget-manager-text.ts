import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {Monitor, Target} from './widget-manager-model.ts';

/** The live monitors, plus the disconnected ones that still hold widgets (and the selected one). */
export function monitorsWithSaved(live: Monitor[], saved: string[], selected: string | null): Monitor[] {
    const monitors = [...live];
    for (const id of selected ? [...saved, selected] : saved) {
        if (!monitors.some(monitor => monitor.id === id))
            monitors.push({id, name: `${id} (déconnecté)`});
    }
    return monitors;
}

/** Where a widget sits: its size and cell on a desktop, or its Dock size (nothing to say in the top bar). `stacked` counts its stack. */
export function placementText(instance: WidgetInstance, target: Target, stacked = 1): string {
    if (target === 'desktop')
        return `${stacked > 1 ? `Pile de ${stacked} · ` : ''}${instance.columns} × ${instance.rows} cases · colonne ${instance.column}, ligne ${instance.row}`;
    return target === 'topbar' ? '' : instance.dockSize === 1 ? 'Format carré' : 'Format large';
}

/** The description of a catalog entry, with the version of those the user imported. */
export function catalogDescription(entry: CatalogEntry): string {
    return [entry.manifest.description, entry.origin === 'user' ? `Importé, version ${entry.manifest.version}.` : ''].filter(Boolean).join(' ');
}

/** The theme icon of a catalog entry, without its symbolic suffix. */
export function catalogIcon(entry: CatalogEntry): string {
    return (entry.manifest.icon || 'applications-utilities').replace(/-symbolic$/, '');
}
