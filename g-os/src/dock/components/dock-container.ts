import {Component, input} from 'gnome-extension-framework/runtime';

@Component({selector: 'g-os-dock-container', templateUrl: './dock-container.gtpl'})
export class DockContainer {
    readonly vertical = input(false);
}
