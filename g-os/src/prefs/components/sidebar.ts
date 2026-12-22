import type Adw from 'gi://Adw';
import type Gtk from 'gi://Gtk';
import {Component, input, output, signal, viewChild} from 'gnome-extension-framework/runtime';

/**
 * The preferences window, as the macOS System Settings: a search field and the list of the pages on the left (icon and
 * title), the content on the right, under a header that names it. services/sidebar.ts shows the pages.
 */
@Component({selector: 'g-os-sidebar', templateUrl: './sidebar.gtpl'})
export class Sidebar {
    readonly pages = input.required<readonly Adw.PreferencesPage[]>();
    /** The title above the content. */
    readonly title = signal('');
    readonly selected = output<number>();
    readonly searched = output<string>();
    private readonly search = viewChild.required<Gtk.SearchEntry>('search');
    private readonly list = viewChild.required<Gtk.ListBox>('list');

    select(index: number): void {
        this.list().select_row(this.list().get_row_at_index(index));
    }

    clearSearch(): void {
        this.search().set_text('');
    }
}
