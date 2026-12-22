import type Gio from 'gi://Gio';
import {Component, input} from 'gnome-extension-framework/runtime';

/** The picture of a widget at the start of a row. A picture asks for the size of its file: the clamps keep it small. */
@Component({selector: 'g-os-widget-picture', templateUrl: './widget-picture.gtpl'})
export class WidgetPicture {
    readonly file = input.required<Gio.File>();
}
