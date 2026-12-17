import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';

/** The transfer progress under an application icon of the Dock: its fill is scaled from 0 to 1. */
@Component({selector: 'g-os-dock-transfer-progress', templateUrl: './dock-transfer-progress.gtpl'})
export class DockTransferProgress {
    readonly width = input(0);
    readonly parts = {bar: null as St.Widget | null, fill: null as St.Widget | null};
    readonly refs = {
        bar: (bar: St.Widget) => { this.parts.bar = bar; bar.set_pivot_point(0, 0); },
        fill: (fill: St.Widget) => { this.parts.fill = fill; fill.set_pivot_point(0, 0); },
    };
}
