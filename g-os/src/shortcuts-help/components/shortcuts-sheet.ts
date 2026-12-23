import {Component, input} from 'gnome-extension-framework/runtime';
import type {ShortcutGroup} from '../models/shortcut-list.ts';

export const COLUMN_WIDTH = 330;

/** The shortcuts in use, by group, in columns. */
@Component({selector: 'g-os-shortcuts-sheet', templateUrl: './shortcuts-sheet.gtpl'})
export class ShortcutsSheet {
    readonly columns = input.required<readonly (readonly ShortcutGroup[])[]>();
    readonly columnWidth = COLUMN_WIDTH;
}
