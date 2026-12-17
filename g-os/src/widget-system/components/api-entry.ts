import {Component, input} from 'gnome-extension-framework/runtime';

@Component({selector: 'g-os-api-entry', templateUrl: './api-entry.gtpl'})
export class ApiEntry {
    readonly hint = input('');
    readonly text = input('');
}
