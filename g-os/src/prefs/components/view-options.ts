import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import {FOLDER_VIEW_OPTIONS} from '../../common/models/app-folders.ts';
import {stringList} from '../services/host.ts';

export type FolderView = 'pile' | 'grille';

interface Option {
    key: string;
    title: string;
    value: number;
    choices: Gtk.StringList | null;
    adjustment: Gtk.Adjustment | null;
}

/** The option rows of a stack or grid view; `values` gives their current values, `changed` saves one. */
@Component({selector: 'g-os-view-options', templateUrl: './view-options.gtpl'})
export class ViewOptions {
    readonly view = input.required<FolderView>();
    readonly values = input.required<() => Record<string, number>>();
    readonly changed = input.required<(key: string, value: number) => void>();
    /** Options that only apply to folders of files are named so (defaults) or left out (application folders). */
    readonly files = input<'mark' | 'show' | 'hide'>('show');
    readonly excluded = input<string[]>([]);
    private readonly widgets = new Map<string, {choices: Gtk.StringList | null; adjustment: Gtk.Adjustment | null}>();

    options(): Option[] {
        const values = this.values()();
        return Object.entries(FOLDER_VIEW_OPTIONS[this.view()])
            .filter(([key, spec]) => !this.excluded().includes(key) && !(spec.filesOnly && this.files() === 'hide'))
            .map(([key, spec]) => {
                let widgets = this.widgets.get(key);
                if (!widgets) {
                    widgets = spec.choices
                        ? {choices: stringList(spec.choices), adjustment: null}
                        : {choices: null, adjustment: new Gtk.Adjustment({lower: spec.min, upper: spec.max, step_increment: 1, page_increment: 10})};
                    this.widgets.set(key, widgets);
                }
                const title = spec.filesOnly && this.files() === 'mark' ? `${spec.title} (dossiers de fichiers)` : spec.title;
                return {key, title, value: values[key], ...widgets};
            });
    }

    round(value: number): number {
        return Math.round(value);
    }

    change(key: string, value: number): void {
        if (this.values()()[key] !== value)
            this.changed()(key, value);
    }
}
