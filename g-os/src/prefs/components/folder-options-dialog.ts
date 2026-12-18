import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {folderViewOptions} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';
import type {FolderView} from './view-options.ts';
import {storeFolderViewOptions} from '../models/folder-view-store.ts';

/** The options of one folder, edited in the dialog and saved together. */
@Component({selector: 'g-os-folder-options-form', templateUrl: './folder-options-dialog.gtpl'})
export class FolderOptionsForm {
    readonly m = input.required<PrefsModel>();
    readonly folderKey = input.required<string>();
    readonly files = input<'show' | 'hide'>('show');
    readonly excluded = input<string[]>([]);
    readonly edits = signal<Record<string, Record<string, number>>>({});

    values(view: FolderView): () => Record<string, number> {
        return () => ({...folderViewOptions(this.m().settings as any, view, this.folderKey()), ...this.edits.get()[view]});
    }

    edit(view: FolderView): (key: string, value: number) => void {
        return (key, value) => {
            const edits = this.edits.get();
            this.edits.set({...edits, [view]: {...edits[view], [key]: value}});
        };
    }

    /** Writes the shown values (`save`) or removes the folder's own options (`reset`). */
    store(response: 'save' | 'reset'): void {
        storeFolderViewOptions(this.m(), this.folderKey(), response, view => this.values(view)(), this.excluded());
    }
}

