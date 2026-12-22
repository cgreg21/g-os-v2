import {Component, output, signal} from 'gnome-extension-framework/runtime';

/** A row found by the search. */
export interface Hit {
    readonly title: string;
    /** Its page and its section. */
    readonly place: string;
}

/** The rows that match the search of the sidebar; choosing one opens its page. */
@Component({selector: 'g-os-search-results', templateUrl: './search-results.gtpl'})
export class SearchResults<T extends Hit = Hit> {
    readonly hits = signal<readonly T[]>([]);
    readonly opened = output<T>();
}
