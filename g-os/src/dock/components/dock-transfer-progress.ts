import {Component, input} from 'gnome-extension-framework/runtime';

/** The transfer progress under an application icon of the Dock: its fill is scaled from 0 to 1. */
@Component({selector: 'g-os-dock-transfer-progress', templateUrl: './dock-transfer-progress.gtpl'})
export class DockTransferProgress {
    readonly width = input(0);
}
