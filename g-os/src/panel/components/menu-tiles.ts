import type Clutter from 'gi://Clutter';
import {Component, computed, input, type DrawFunction, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** A square of a menu: something to do, a state to turn on, or one choice among the others. */
export interface MenuTile {
    readonly key: string;
    readonly label: string;
    /** None for a choice that its text is enough to tell, such as a scale. */
    readonly iconName?: string;
    /** Drawn over the label: a workspace with its windows. */
    readonly picture?: DrawFunction;
    /** The icon says it all, as on a player: the label is only for the screen readers. */
    readonly iconOnly?: boolean;
    readonly accessibleName?: string;
    /** On, or chosen: it takes the accent colour. */
    readonly active?: boolean;
    readonly sensitive?: boolean;
    /** What it does cannot be taken back: it takes a red tint under the pointer. */
    readonly danger?: boolean;
    activate(): void;
}

@Component({selector: 'g-os-menu-tiles', templateUrl: './menu-tiles.gtpl'})
export class MenuTiles {
    readonly tiles = input.required<ReadonlySignal<readonly MenuTile[]>>();
    readonly columns = input(3);
    readonly Boolean = Boolean;
    private readonly laidOut = computed(() => {
        const [tiles, columns] = [this.tiles().get(), this.columns()];
        return Array.from({length: Math.ceil(tiles.length / columns)}, (_, row) =>
            ({key: row, tiles: tiles.slice(row * columns, (row + 1) * columns)}));
    });

    rows() {
        return this.laidOut.get();
    }

    tileClass({danger, iconName, picture}: MenuTile): string {
        return `g-os-menu-tile${danger ? ' g-os-menu-tile-danger' : ''}${iconName || picture ? '' : ' g-os-menu-tile-text'}`;
    }
}

/** Mounts the tiles; destroying their actor destroys the view. */
export function createMenuTiles(tiles: ReadonlySignal<readonly MenuTile[]>, columns: number): Clutter.Actor {
    return mountShellView(MenuTiles, {tiles, columns}).view.node;
}
