import {Component, input} from 'gnome-extension-framework/runtime';

/** The QR code that pairs a phone or a tablet. */
@Component({selector: 'g-os-pair-view', templateUrl: './pair-view.gtpl'})
export class PairView {
    /** The Shell's own QR code, embedded as it is. */
    readonly code = input.required<unknown>();
}
