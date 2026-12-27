import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {FOLDER_VIEWS, folderViewOptions, type FolderView} from '../../common/models/folder-views.ts';
import type {PrefsModel} from '../models/model.ts';
import {storeFolderViewOptions} from '../models/folder-view-store.ts';
import {stringList} from '../services/host.ts';

/** The options of one folder, edited in the dialog and saved together. */
@Component({selector: 'g-os-folder-options-form', templateUrl: './folder-options-dialog.gtpl'})
export class FolderOptionsForm {
    readonly m = input.required<PrefsModel>();
    readonly folderKey = input.required<string>();
    readonly files = input<'show' | 'hide'>('show');
    readonly excluded = input<string[]>([]);
    /** The view whose options show at first. */
    readonly first = input.required<FolderView>();
    readonly titles = stringList(FOLDER_VIEWS.map(({title}) => title));
    private readonly chosen = signal<FolderView | null>(null);
    readonly edits = signal<Partial<Record<FolderView, Record<string, number>>>>({});

    shown(): FolderView {
        return this.chosen.get() ?? this.first();
    }

    index(): number {
        return FOLDER_VIEWS.findIndex(({key}) => key === this.shown());
    }

    choose(index: number): void {
        this.chosen.set(FOLDER_VIEWS[index]!.key);
    }

    values(view: FolderView): () => Record<string, number> {
        return () => ({...folderViewOptions(this.m().settings as any, view, this.folderKey()), ...this.edits.get()[view]});
    }

    edit(view: FolderView): (key: string, value: number) => void {
        return (key, value) => {
            const edits = this.edits.get();
            this.edits.set({...edits, [view]: {...edits[view], [key]: value}});
        };
    }

    /** Writes the options of the views that were changed (`save`) or removes the folder's own options (`reset`). */
    store(response: 'save' | 'reset'): void {
        storeFolderViewOptions(this.m(), this.folderKey(), response,
            Object.fromEntries((Object.keys(this.edits.get()) as FolderView[]).map(view => [view, this.values(view)()])), this.excluded());
    }
}

