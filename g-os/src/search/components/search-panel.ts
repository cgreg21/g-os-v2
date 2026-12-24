import {Component, input, output} from 'gnome-extension-framework/runtime';
import {registerShellComponent} from 'gnome-extension-framework/ui';
import type {SearchList, SearchResult} from '../models/search-list.ts';
import {SearchRow} from './search-row.ts';

registerShellComponent(SearchRow);

/** The quick search: a large field, then what it finds, kind by kind. */
@Component({selector: 'g-os-search-panel', templateUrl: './search-panel.gtpl'})
export class SearchPanel {
    readonly list = input.required<SearchList>();
    readonly picked = output<SearchResult>();
    readonly width = 640;
}
