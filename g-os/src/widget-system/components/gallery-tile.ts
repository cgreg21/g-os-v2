import Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input, output, viewChild} from 'gnome-extension-framework/runtime';
import {pulse} from '../../common/services/motion.ts';

/** A widget of the gallery: its capture (an icon when it has none), its name and its description. */
@Component({selector: 'g-os-gallery-tile', templateUrl: './gallery-tile.gtpl'})
export class GalleryTile {
    readonly name = input('');
    readonly description = input('');
    /** The file of the capture, a PNG or a JPG. */
    readonly preview = input('');
    readonly picked = output<void>();
    readonly tileWidth = 176;
    private readonly button = viewChild.required<St.Button>('button');

    /** A background keeps the shape of the capture: that of a top bar widget is much wider than the tile. */
    pictureStyle(): string {
        return `background-image: url("${Gio.File.new_for_path(this.preview()).get_uri()}"); background-size: contain;`;
    }

    press(): void {
        pulse(this.button());
        this.picked.emit();
    }
}
