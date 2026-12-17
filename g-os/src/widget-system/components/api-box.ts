import {Component, input} from 'gnome-extension-framework/runtime';

/**
 * The building blocks of the widget api: a box, a label, an icon and an entry. Widgets may pass any other St
 * property; those are set on the actor once the template has made it.
 */
@Component({selector: 'g-os-api-box', templateUrl: './api-box.gtpl'})
export class ApiBox {
    readonly styleClass = input('');
    readonly orientation = input(0);
}
