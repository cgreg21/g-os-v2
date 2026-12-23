import {Component, input} from 'gnome-extension-framework/runtime';

/** The QR code of a Wi-Fi network, with its name. */
@Component({selector: 'g-os-wifi-code-view', templateUrl: './wifi-code-view.gtpl'})
export class WifiCodeView {
    readonly name = input.required<string>();
    /** The Shell's own QR code, embedded as it is. */
    readonly code = input.required<unknown>();
}
