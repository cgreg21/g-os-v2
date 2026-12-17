import Pango from 'gi://Pango';
import type St from 'gi://St';
import {Component} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The Dash-style tooltip of the Dock and of its widgets; long titles wrap. Shown and placed by its owner. */
@Component({selector: 'g-os-dock-tooltip', templateUrl: './dock-tooltip.gtpl'})
export class DockTooltip {
    readonly refs = {
        label: (label: St.Label) => {
            label.clutter_text.line_wrap = true;
            label.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
        },
    };
}

/** Creates a hidden tooltip; the caller adds it to the chrome and destroys it. */
export function createDockTooltip(): St.Label {
    const view = mountShellView(DockTooltip, {});
    const label = view.view.node as St.Label;
    return label;
}
