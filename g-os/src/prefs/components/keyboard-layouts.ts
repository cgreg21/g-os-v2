import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {stringList} from '../services/host.ts';
import {chooseLayout, keyboardRows, layoutChoices, sessionLayouts, type KeyboardRow} from '../services/keyboard-layouts.ts';

/** The keyboards met until now, each with its layout. */
@Component({selector: 'g-os-keyboard-layouts', templateUrl: './keyboard-layouts.gtpl'})
export class KeyboardLayouts {
    readonly m = input.required<PrefsModel>();
    private readonly layouts = sessionLayouts();
    /** Made once: a row whose list is replaced chooses its first line again, which would never end. */
    readonly choices = stringList(layoutChoices(this.layouts, false));
    readonly pointerChoices = stringList(layoutChoices(this.layouts, true));

    help(): string {
        return this.layouts.length > 1
            ? 'Chaque clavier garde la disposition choisie avec lui, par Super+Espace ou ici, et la retrouve dès que vous l’utilisez. La première touche garde l’ancienne.'
            : 'Il faut au moins deux dispositions : ajoutez-les dans les paramètres de GNOME, page Clavier.';
    }

    rows(): KeyboardRow[] {
        return keyboardRows(this.m(), this.layouts);
    }

    choose(id: string, index: number): void {
        chooseLayout(this.m(), id, this.layouts[index - 1]);
    }
}
