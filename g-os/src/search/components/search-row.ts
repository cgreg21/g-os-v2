import {Component, input, output} from 'gnome-extension-framework/runtime';
import type {SearchResult} from '../models/search-list.ts';

/** A line of the search: the icon and the name of what it opens, and where it comes from. */
@Component({selector: 'g-os-search-row', templateUrl: './search-row.gtpl'})
export class SearchRow {
    readonly result = input.required<SearchResult>();
    readonly selected = input(false);
    readonly picked = output<void>();
}
