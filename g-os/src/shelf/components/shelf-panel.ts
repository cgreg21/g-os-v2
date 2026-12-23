import type Gdk from 'gi://Gdk';
import type Gio from 'gi://Gio';
import {Component, input, output} from 'gnome-extension-framework/runtime';
import {itemName, type ShelfItem, type ShelfList} from '../models/shelf-list.ts';

/** How a line looks, besides its name. */
export interface ItemLook {
    readonly icon: Gio.Icon;
    /** A small copy of a picture, once it is read. */
    readonly preview: Gdk.Texture | null;
}

/** What a line gives when it is dragged. */
export interface Dragged {
    give(): Gdk.ContentProvider;
}

/** What the shelf holds: each line can be dragged out, and all the files together. */
@Component({selector: 'g-os-shelf-panel', templateUrl: './shelf-panel.gtpl'})
export class ShelfPanel {
    readonly list = input.required<ShelfList>();
    readonly look = input.required<(item: ShelfItem) => ItemLook>();
    /** What a drag of these lines gives to the application that receives them. */
    readonly content = input.required<(items: readonly ShelfItem[]) => Gdk.ContentProvider>();
    readonly taken = output<readonly ShelfItem[]>();
    readonly name = itemName;

    filesTitle(): string {
        return `Prendre les ${this.list().files().length} fichiers`;
    }

    drag(items: readonly ShelfItem[]): Dragged {
        return {give: () => this.content()(items)};
    }
}
