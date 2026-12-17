import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The rubber band drawn while selecting desktop icons; its owner moves and sizes it. */
@Component({selector: 'g-os-selection-band', templateUrl: './selection-band.gtpl'})
export class SelectionBand {
    readonly x = input(0);
    readonly y = input(0);
}

export function createSelectionBand(x: number, y: number): St.Widget {
    const view = mountShellView(SelectionBand, {x, y});
    const band = view.view.node as St.Widget;
    return band;
}
