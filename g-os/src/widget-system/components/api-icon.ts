import {Component, input} from 'gnome-extension-framework/runtime';

/** Widget icons are drawn in full colour: the symbolic variant of a name is not used. */
@Component({selector: 'g-os-api-icon', templateUrl: './api-icon.gtpl'})
export class ApiIcon {
    readonly iconName = input('');
    readonly size = input(24);
}
