import {Component, input, output} from 'gnome-extension-framework/runtime';
import {registerShellComponent} from 'gnome-extension-framework/ui';
import type {CatalogEntry} from '../models/catalog.ts';
import type {GalleryState} from '../models/gallery-state.ts';
import {GalleryTile} from './gallery-tile.ts';

export const GALLERY_WIDTH = 760;
export const GALLERY_HEIGHT = 520;

registerShellComponent(GalleryTile);

/** The widget gallery: the switch of the target, the search, the categories on the left and the tiles in lines of three. */
@Component({selector: 'g-os-widget-gallery', templateUrl: './widget-gallery.gtpl'})
export class WidgetGalleryView {
    readonly state = input.required<GalleryState>();
    readonly added = output<CatalogEntry>();
    readonly closed = output<void>();
    readonly width = GALLERY_WIDTH;
    readonly height = GALLERY_HEIGHT;
}
