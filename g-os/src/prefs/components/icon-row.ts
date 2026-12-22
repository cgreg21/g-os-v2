import Gio from 'gi://Gio';
import {Component, computed, input, output} from 'gnome-extension-framework/runtime';
import {toGioIcon} from 'gnome-extension-framework/ui';
import {stringList} from '../services/host.ts';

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
    readonly model = computed(() => stringList(this.names()));

    index(): number {
        return this.names().indexOf(this.value());
    }

    preview(): Gio.Icon {
        return toGioIcon(Gio, this.icon());
    }

    choose(index: number): void {
        const name = this.names()[index];
        if (name)
            this.pick.emit(name);
    }
}
