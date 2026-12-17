import GLib from 'gi://GLib';
import {errorMessage, formatClock} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The formats of the choice row, in the order of its `choices`, then "Personnalisé". */
export const CLOCK_PRESETS = ['%H:%M', '%I:%M %p', '%d/%m/%Y %H:%M', '%H:%M:%S'];
export const CLOCK_HELP = '%a : jour, %d : jour du mois, %b : mois, %Y : année, ' +
    '%H:%M : heure 24 h, %I:%M %p : heure 12 h, %S : secondes. Exemple : %d/%m/%Y %H:%M';

/** The preview line of a format, or the error it has; the help is added for a custom format. */
export function clockFormatPreview(format: string, error: string, showHelp: boolean): string {
    let text = error;
    if (!text) {
        try {
            text = `Aperçu : ${formatClock(GLib.DateTime.new_now_local(), format)}`;
        } catch (caught) {
            text = errorMessage(caught);
        }
    }
    return showHelp ? `${text}\n${CLOCK_HELP}` : text;
}

/** Saves a format after checking it. Returns the error to show, or null when the format is saved. */
export function saveClockFormat(m: PrefsModel, key: string, format: string): string | null {
    try {
        formatClock(GLib.DateTime.new_now_local(), format);
        if (!m.settings.set_string(key, format))
            throw new Error('Impossible d’enregistrer le format de l’horloge.');
        return null;
    } catch (error) {
        return errorMessage(error);
    }
}
