import {WIDGET_GRID_SIZE} from '../../widget-system/models/instances.ts';

export function desktopIconLayoutKey(monitor, itemId) {
    return `${monitor.connector || `monitor-${monitor.index}`}|${itemId}`;
}

export function desktopSpecialFolderIcon(uri, specialFolders) {
    return specialFolders.find(folder => folder.uri === uri)?.iconName ?? null;
}

export function desktopIconGridPosition(index, monitor, cellSize, savedPosition: any = null, columnSpan = 1, alignment = 0,
    rowHeight = cellSize, gridSize = WIDGET_GRID_SIZE, occupied: any[] = []) {
    const grid = Math.max(8, Math.min(128, Math.round(Number(gridSize) || WIDGET_GRID_SIZE)));
    const cell = Math.ceil(Math.max(64, cellSize) / grid) * grid;
    const rowStep = Math.ceil(Math.max(cell, rowHeight) / grid) * grid;
    const span = Math.max(1, columnSpan);
    const tileWidth = cell * span;
    const columns = Math.max(1, Math.floor(monitor.width / tileWidth));
    const rows = Math.max(1, Math.floor(monitor.height / rowStep));
    const capacity = columns * rows;
    const maxX = Math.floor(Math.max(0, monitor.width - tileWidth) / grid) * grid;
    const maxY = Math.floor(Math.max(0, monitor.height - rowStep) / grid) * grid;
    const defaultPosition = slot => {
        const page = Math.floor(slot / capacity);
        const column = Math.floor(slot % capacity / rows);
        return {
            x: alignment === 1 ? Math.max(0, maxX - column * tileWidth) : column * tileWidth,
            y: slot % rows * rowStep + page * rows * rowStep,
        };
    };
    let position = alignment === 2 && savedPosition &&
        Number.isFinite(savedPosition.x) && Number.isFinite(savedPosition.y)
        ? {x: Math.max(0, Math.min(maxX, Math.round(savedPosition.x / grid) * grid)),
            y: Math.max(0, Math.min(maxY, Math.round(savedPosition.y / grid) * grid))}
        : defaultPosition(index);
    let candidate = 0;
    while (occupied.some(rect => position.x < rect.x + rect.width && position.x + tileWidth > rect.x &&
        position.y < rect.y + rect.height && position.y + rowStep > rect.y))
        position = defaultPosition(candidate++);
    return position;
}

export function classifyDesktopMount(uri, removable = false) {
    const scheme = String(uri).match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase() ?? '';
    if (scheme && scheme !== 'file')
        return 'network';
    return removable ? 'removable' : null;
}
