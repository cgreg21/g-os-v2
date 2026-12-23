import {Component, input, output} from 'gnome-extension-framework/runtime';

/** The handle at the edge of the screen while the shelf holds something: how many, and a click opens it. */
@Component({selector: 'g-os-shelf-tab', templateUrl: './shelf-tab.gtpl'})
export class ShelfTab {
    readonly count = input.required<number>();
    readonly right = input(true);
    readonly opened = output<void>();
}
