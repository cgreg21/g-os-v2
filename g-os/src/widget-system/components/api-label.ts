import {Component, input} from 'gnome-extension-framework/runtime';

@Component({selector: 'g-os-api-label', templateUrl: './api-label.gtpl'})
export class ApiLabel {
    readonly text = input('');
}
