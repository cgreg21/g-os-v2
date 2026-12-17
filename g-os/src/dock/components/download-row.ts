import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

/** The content of a row of the downloads menu: the file icon, its name and its details (type, date). */
@Component({selector: 'g-os-download-row', templateUrl: './download-row.gtpl'})
export class DownloadRow {
    readonly name = input('');
    readonly details = input('');
    readonly gicon = input<Gio.Icon | null>(null);
    /** A download that may still be in progress gets a save icon. */
    readonly partial = input(false);
    title: St.Label | null = null;

    readonly refs = {
        ellipsize: (label: St.Label) => {
            label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            this.title ??= label;
        },
    };

    icon(): Gio.Icon {
        const gicon = this.gicon();
        if (!this.partial() && gicon)
            return gicon;
        return new Gio.ThemedIcon({name: this.partial() ? 'document-save-symbolic' : 'text-x-generic-symbolic'});
    }
}

/** Fills a popup-menu item with a download row and returns its name label. */
export function fillDownloadRow(item: St.Widget, inputs: InputProps<Pick<DownloadRow, 'name' | 'details' | 'gicon' | 'partial'>>): St.Label {
    const view = mountShellView(DownloadRow, inputs as Record<string, unknown>);
    item.add_child(view.view.node);
    return view.instance.title!;
}
