import {Component, input} from 'gnome-extension-framework/runtime';

/** The icon of a widget that has no data, at its place while the layout is edited. */
@Component({selector: 'g-os-stand-in', templateUrl: './stand-in.gtpl'})
export class StandIn {
    readonly surface = input<'desktop' | 'dock' | 'topbar'>('desktop');
    readonly name = input('');
    readonly icon = input('');
    readonly size = input(16);
}
