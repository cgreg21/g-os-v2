import type Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import {DockFolderScroll} from './dock-folder-scroll.ts';

interface GridRow {
    readonly key: number;
    readonly items: readonly {key: number; actor: Clutter.Actor}[];
}

/** The items of a folder opened as a grid, row by row. */
@Component({selector: 'g-os-dock-folder-grid', templateUrl: './dock-folder-grid.gtpl'})
export class DockFolderGrid {
    readonly rows = input<readonly GridRow[]>([]);
    readonly rowSpacing = input(0);
    readonly columnSpacing = input(0);
}

const mount = (view: {view: {node: Clutter.Actor}; destroy(): void}) => {
    return view.view.node;
};

/** Lays `items` out in rows of `columns`. */
export function createDockFolderGrid(items: readonly Clutter.Actor[], columns: number, rowSpacing: number, columnSpacing: number) {
    const rows: GridRow[] = [];
    for (let index = 0; index < items.length; index += columns)
        rows.push({key: index, items: items.slice(index, index + columns).map((actor, column) => ({key: index + column, actor}))});
    return mount(mountShellView(DockFolderGrid, {rows, rowSpacing, columnSpacing})) as St.BoxLayout;
}

export function createDockFolderScroll(content: Clutter.Actor, width: number, height: number, overlay = false) {
    return mount(mountShellView(DockFolderScroll, {content, width, height, overlay})) as St.ScrollView;
}

/** A view as high as its content, that scrolls above `maxHeight`: its content may grow while it is shown. */
export function createDockFolderPane(content: Clutter.Actor, maxHeight: number) {
    return mount(mountShellView(DockFolderScroll, {content, width: 0, height: 0, maxHeight})) as St.ScrollView;
}
