import type Adw from 'gi://Adw';
import type Gtk from 'gi://Gtk';
import {Component, input, output, signal, viewChild} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import type {SectionedPage} from '../models/pages.ts';

/**
 * The preferences window, as the macOS System Settings: a search field and the list of the pages on the left (icon and
 * title), the content on the right, under a header that names it and the switcher of its sections. services/sidebar.ts
 * shows the pages.
 */
@Component({selector: 'g-os-sidebar', templateUrl: './sidebar.gtpl'})
export class Sidebar {
    readonly m = input.required<PrefsModel>();
    readonly pages = input.required<readonly SectionedPage[]>();
    /** The sections of each page. */
    readonly stacks = input.required<readonly Adw.ViewStack[]>();
    /** The page shown, and whether the results of a search are in its place. */
    readonly index = signal(0);
    readonly searching = signal(false);
    readonly selected = output<number>();
    readonly searched = output<string>();
    private readonly search = viewChild.required<Gtk.SearchEntry>('search');
    private readonly list = viewChild.required<Gtk.ListBox>('list');

    page(): SectionedPage {
        return this.pages()[this.index.get()];
    }

    hasSections(): boolean {
        return !this.searching.get() && this.page().sections.length > 1;
    }

    /** The settings shown have no effect until the Dock is. */
    dockMissing(): boolean {
        return !this.searching.get() && Boolean(this.page().needsDock) && !this.m().s['show-dock'];
    }

    showDock(): void {
        this.m().s['show-dock'] = true;
    }

    select(index: number): void {
        this.list().select_row(this.list().get_row_at_index(index));
    }

    clearSearch(): void {
        this.search().set_text('');
    }
}
