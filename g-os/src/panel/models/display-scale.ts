import {currentLogicalMonitor, monitorsPayload, type MonitorsPayload} from '../../core/models/monitors-config.ts';

export function scaleLabel(scale: number): string {
    return `${Math.round(scale * 100)} %`;
}

export function connectorAtPosition(state: any, monitor: {x: number; y: number}): string | null {
    const logical = state?.logicalMonitors?.find((item: any[]) =>
        item[0] === monitor.x && item[1] === monitor.y);
    return logical?.[5]?.[0]?.[0] ?? null;
}

export function availableDisplayScales(state: any, connector: string): number[] {
    const current = currentLogicalMonitor(state, connector);
    const supported = new Set<number>();
    if (current)
        supported.add(Number(current[2]));
    for (const monitor of state?.monitors ?? []) {
        const monitorConnector = monitor?.[0]?.[0];
        if (monitorConnector !== connector)
            continue;
        for (const mode of monitor[1] ?? []) {
            const properties = mode[6] ?? {};
            if (!properties['is-current'])
                continue;
            for (const scale of mode[5] ?? [])
                supported.add(Number(scale));
        }
    }
    return [...supported].filter(scale => Number.isFinite(scale) && scale > 0)
        .sort((first, second) => first - second);
}

/** What `ApplyMonitorsConfig` takes to change the scale of a screen, or of all when they must share theirs. */
export function displayScaleApplyPayload(state: any, connector: string, scale: number): MonitorsPayload | null {
    const target = currentLogicalMonitor(state, connector);
    if (!target || !Number.isFinite(scale) || scale <= 0)
        return null;
    const shared = Boolean(state.properties?.['global-scale-required']);
    return monitorsPayload(state, logical => shared || logical === target ? {scale} : {});
}

/** The four ways to turn a screen, in the order of Mutter's transforms, named as in the settings of GNOME. */
export const ORIENTATIONS = [
    {label: 'Paysage', name: 'Paysage', iconName: 'orientation-landscape-symbolic'},
    {label: 'Gauche', name: 'Portrait, tourné à gauche', iconName: 'orientation-portrait-left-symbolic'},
    {label: 'Inversé', name: 'Paysage inversé', iconName: 'orientation-landscape-inverse-symbolic'},
    {label: 'Droite', name: 'Portrait, tourné à droite', iconName: 'orientation-portrait-right-symbolic'},
] as const;

export function displayTransformApplyPayload(state: any, connector: string, transform: number): MonitorsPayload | null {
    const target = currentLogicalMonitor(state, connector);
    return target && monitorsPayload(state, logical => logical === target ? {transform} : {});
}
