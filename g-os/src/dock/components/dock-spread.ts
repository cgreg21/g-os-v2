import type Clutter from 'gi://Clutter';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

interface SpreadItem {
    readonly key: number;
    readonly actor: Clutter.Actor;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** Items each at their own place: a Dock folder opened as a fan or as an arc. */
@Component({selector: 'g-os-dock-spread', templateUrl: './dock-spread.gtpl'})
export class DockSpread {
    readonly items = input<readonly SpreadItem[]>([]);
    readonly width = input(0);
    readonly height = input(0);
}

export function createDockSpread(items: readonly Omit<SpreadItem, 'key'>[], width: number, height: number) {
    return mountShellView(DockSpread, {items: items.map((item, key) => ({...item, key})), width, height}).view.node as St.Widget;
}
