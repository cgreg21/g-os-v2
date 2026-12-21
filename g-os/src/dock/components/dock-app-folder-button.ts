import Clutter from 'gi://Clutter';
import St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {gioIcon} from 'gnome-extension-framework/ui';
import type {FolderPreviewLayout} from '../models/folder-preview.ts';
import {ICON_SHADOW_SKIP_CLASS} from '../../common/services/icon-shadow.ts';

/** Style class of the frame or tile behind the preview, by `background` of the folder's presentation. */
const BACKGROUND_CLASSES = ['', 'g-os-dock-app-folder-tile', 'g-os-dock-app-folder-frame'];

/**
 * The Dock button of an application folder without an icon of its own: a preview of its first applications, laid out
 * by `folderPreviewLayout`. The preview keeps its icons out of the Dock's icon shadow: the folder's own option owns them.
 */
@Component({selector: 'g-os-dock-app-folder-button', templateUrl: './dock-app-folder-button.gtpl'})
export class DockAppFolderButton {
    readonly name = input('');
    readonly iconSize = input(48);
    readonly padding = input(0);
    readonly layout = input<FolderPreviewLayout>({width: 48, height: 48, cells: []});
    readonly background = input(0);
    readonly fallbackGicon = gioIcon('application-x-executable');

    readonly refs = {
        preview: (preview: St.Widget) => {
            // Each icon sits at the position the layout gives it. The icons are added here rather than with `@for`:
            // GEF wraps an `@for` in a box that lays its children out in a row and ignores the fixed positions.
            preview.layout_manager = new Clutter.FixedLayout();
            for (const cell of this.layout().cells) {
                preview.add_child(new St.Icon({gicon: cell.gicon, fallback_gicon: this.fallbackGicon, icon_size: cell.size,
                    x: cell.x, y: cell.y}));
            }
        },
    };

    previewClass(): string {
        return ['g-os-dock-app-folder-preview', ICON_SHADOW_SKIP_CLASS, BACKGROUND_CLASSES[this.background()] ?? ''].filter(Boolean).join(' ');
    }
}
