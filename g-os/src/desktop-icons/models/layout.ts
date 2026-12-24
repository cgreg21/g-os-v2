import { clamp } from 'gnome-extension-framework/runtime';
import {WIDGET_GRID_SIZE} from '../../widget-system/models/instances.ts';

export function desktopIconLayoutKey(monitor, itemId) {
    return `${monitor.connector || `monitor-${monitor.index}`}|${itemId}`;
}

export function desktopSpecialFolderIcon(uri, specialFolders) {
    return specialFolders.find(folder => folder.uri === uri)?.iconName ?? null;
}

export function desktopIconGridPosition(index, monitor, cellSize, savedPosition: any = null, columnSpan = 1, alignment = 0,
    rowHeight = cellSize, gridSize = WIDGET_GRID_SIZE, occupied: any[] = []) {
    const grid = clamp(Math.round(Number(gridSize) || WIDGET_GRID_SIZE), 8, 128);
    const cell = Math.ceil(Math.max(64, cellSize) / grid) * grid;
    const rowStep = Math.ceil(Math.max(cell, rowHeight) / grid) * grid;
    const span = Math.max(1, columnSpan);
    const tileWidth = cell * span;
    // One column on the left and right, and one row on the top and bottom, are kept free around the screen.
    const marginX = grid;
    const marginY = grid;
    const innerWidth = Math.max(0, monitor.width - 2 * marginX);
    const innerHeight = Math.max(0, monitor.height - 2 * marginY);
    const columns = Math.max(1, Math.floor(innerWidth / tileWidth));
    const rows = Math.max(1, Math.floor(innerHeight / rowStep));
    const capacity = columns * rows;
    const maxX = marginX + Math.floor(Math.max(0, innerWidth - tileWidth) / grid) * grid;
    const maxY = marginY + Math.floor(Math.max(0, innerHeight - rowStep) / grid) * grid;
    const defaultPosition = slot => {
        const page = Math.floor(slot / capacity);
        const column = Math.floor(slot % capacity / rows);
        return {
            x: alignment === 1 ? Math.max(marginX, maxX - column * tileWidth) : marginX + column * tileWidth,
            y: marginY + slot % rows * rowStep + page * rows * rowStep,
        };
    };
    let position = alignment === 2 && savedPosition &&
        Number.isFinite(savedPosition.x) && Number.isFinite(savedPosition.y)
        ? {x: clamp(Math.round(savedPosition.x / grid) * grid, marginX, maxX),
            y: clamp(Math.round(savedPosition.y / grid) * grid, marginY, maxY)}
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
