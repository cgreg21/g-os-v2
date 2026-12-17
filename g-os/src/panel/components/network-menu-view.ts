import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The body of the network menu: the connection, one line per service with its details, then the traffic. */
@Component({selector: 'g-os-network-menu-view', templateUrl: './network-menu-view.gtpl'})
export class NetworkMenuView {
    /** The NetworkStatusMenu that owns the state shown here. */
    readonly network = input<any>();
}

/** Mounts the body; destroying its actor destroys the view. */
export function createNetworkMenuView(network: unknown) {
    const view = mountShellView(NetworkMenuView, {network});
    return view.view.node;
}
