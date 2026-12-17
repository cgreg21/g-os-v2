export function scaleLabel(scale: number): string {
    return `${Math.round(scale * 100)} %`;
}

export function currentLogicalMonitor(state: any, connector: string): any | null {
    if (!state?.logicalMonitors)
        return null;
    return state.logicalMonitors.find((logical: any[]) =>
        (logical[5] ?? []).some((monitor: any[]) => monitor[0] === connector)) ?? null;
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

/** Build an ApplyMonitorsConfig payload, preserving every monitor's layout and mode. */
export function displayScaleApplyPayload(state: any, connector: string, scale: number):
    {serial: number; logicalMonitors: any[]; properties: any} | null {
    if (!Number.isFinite(scale) || scale <= 0)
        return null;
    const target = currentLogicalMonitor(state, connector);
    if (!target)
        return null;

    const currentModeByConnector = new Map<string, string>();
    const dimensionsByConnector = new Map<string, [number, number]>();
    for (const monitor of state.monitors ?? []) {
        const monitorConnector = monitor?.[0]?.[0];
        if (!monitorConnector)
            continue;
        const modes = monitor[1] ?? [];
        const mode = modes.find((candidate: any[]) => candidate[6]?.['is-current']);
        if (mode) {
            currentModeByConnector.set(monitorConnector, mode[0]);
            dimensionsByConnector.set(monitorConnector, [mode[1], mode[2]]);
        }
    }

    const globalScaleRequired = Boolean(state.properties?.['global-scale-required']);
    const logicalMonitors = (state.logicalMonitors ?? []).map((logical: any[]) => {
        const logicalScale = globalScaleRequired ||
            (logical[5] ?? []).some((monitor: any[]) => monitor[0] === connector)
            ? scale : Number(logical[2]);
        const monitors = (logical[5] ?? []).map((monitor: any[]) => {
            const monitorConnector = monitor[0];
            return [monitorConnector, currentModeByConnector.get(monitorConnector), {}];
        });
        return [logical[0], logical[1], logicalScale, logical[3], logical[4], monitors];
    });
    if (logicalMonitors.length === 0 ||
        logicalMonitors.some((logical: any[]) => logical[5].some((monitor: any[]) => !monitor[1])))
        return null;

    if (logicalMonitors.length > 1 && state.properties?.['layout-mode'] === 1) {
        const sizes = logicalMonitors.map((logical: any[], index: number) => {
            const dimensions = dimensionsByConnector.get(logical[5][0]?.[0]);
            if (!dimensions)
                return null;
            const [width, height] = logical[3] % 2 ? [dimensions[1], dimensions[0]] : dimensions;
            const oldScale = Number(state.logicalMonitors[index][2]);
            return {
                oldWidth: Math.round(width / oldScale), oldHeight: Math.round(height / oldScale),
                width: Math.round(width / logical[2]), height: Math.round(height / logical[2]),
            };
        });
        if (sizes.some((size: any) => !size))
            return null;
        // Keep adjacent displays connected as their logical dimensions change.
        const positioned = new Set<number>([Math.max(0, logicalMonitors.findIndex((logical: any[]) => logical[4]))]);
        const pending = [...positioned];
        while (pending.length) {
            const index = pending.shift()!;
            const old = state.logicalMonitors[index];
            const next = logicalMonitors[index];
            const size = sizes[index]!;
            for (let otherIndex = 0; otherIndex < logicalMonitors.length; otherIndex++) {
                if (positioned.has(otherIndex))
                    continue;
                const other = state.logicalMonitors[otherIndex];
                const otherSize = sizes[otherIndex]!;
                const target = logicalMonitors[otherIndex];
                const overlapsY = old[1] < other[1] + otherSize.oldHeight && other[1] < old[1] + size.oldHeight;
                const overlapsX = old[0] < other[0] + otherSize.oldWidth && other[0] < old[0] + size.oldWidth;
                if (overlapsY && (other[0] === old[0] + size.oldWidth || old[0] === other[0] + otherSize.oldWidth)) {
                    target[0] = other[0] > old[0] ? next[0] + size.width : next[0] - otherSize.width;
                    const offset = other[1] - old[1];
                    target[1] = next[1] + Math.max(1 - otherSize.height,
                        Math.min(size.height - 1, offset));
                } else if (overlapsX && (other[1] === old[1] + size.oldHeight || old[1] === other[1] + otherSize.oldHeight)) {
                    target[1] = other[1] > old[1] ? next[1] + size.height : next[1] - otherSize.height;
                    const offset = other[0] - old[0];
                    target[0] = next[0] + Math.max(1 - otherSize.width,
                        Math.min(size.width - 1, offset));
                } else {
                    continue;
                }
                positioned.add(otherIndex);
                pending.push(otherIndex);
            }
        }
        if (positioned.size !== logicalMonitors.length)
            return null;
        const minX = Math.min(...logicalMonitors.map((logical: any[]) => logical[0]));
        const minY = Math.min(...logicalMonitors.map((logical: any[]) => logical[1]));
        for (const logical of logicalMonitors) {
            logical[0] -= minX;
            logical[1] -= minY;
        }
    }

    const properties: any = {};
    if (state.properties?.['layout-mode'] !== undefined)
        properties.layout = state.properties['layout-mode'];
    return {serial: Number(state.serial), logicalMonitors, properties};
}
