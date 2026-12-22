import Gio from 'gi://Gio';
import {Component, input, output} from 'gnome-extension-framework/runtime';
import {toGioIcon} from 'gnome-extension-framework/ui';

/** The icon picker of every page: a searchable grid of theme icons and, with `browsable`, an image file. */
@Component({selector: 'g-os-icon-row', templateUrl: './icon-row.gtpl'})
export class IconRow {
    readonly title = input.required<string>();
    readonly subtitle = input('');
    readonly sensitive = input(true);
    /** The theme icons offered, and the chosen one (empty when it is an image or the default). */
    readonly names = input.required<readonly string[]>();
    readonly value = input('');
    /** What the button shows: a theme icon name, a `file://` URI or a Gio icon. */
    readonly icon = input.required<string | Gio.Icon>();
    readonly browsable = input(true);
    /** The icon is not the default one: it can be reset. */
    readonly custom = input(false);
    readonly pick = output<string>();
    readonly browse = output();
    readonly reset = output();

    preview(): Gio.Icon {
        return toGioIcon(Gio, this.icon());
    }
}
