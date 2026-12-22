import type Gtk from 'gi://Gtk';
import {Component, input, model, viewChild} from 'gnome-extension-framework/runtime';

/** A search field above a scrolled list, which is the `<ng-content />`: the content of a picker's popover. */
@Component({selector: 'g-os-search-list', templateUrl: './search-list.gtpl'})
export class SearchList {
    readonly width = input(420);
    readonly search = model('');
    private readonly field = viewChild.required<Gtk.SearchEntry>('field');

    typed(): void {
        this.search.set(this.field().text);
    }
}
