import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** Puts every key back to its default, except the saved window buttons layout. */
function resetSettings(settings: Gio.Settings): void {
    const defaults = Gio.Settings.new_full(settings.settings_schema, null, null);
    defaults.delay();
    for (const key of settings.settings_schema.list_keys()) {
        if (key !== 'window-button-layout-backup' && defaults.is_writable(key))
            defaults.reset(key);
    }
    defaults.apply();
}

/** The system page: window buttons and blur, Cover Flow, search shortcut and reset. */
@Component({selector: 'g-os-system-page', templateUrl: './system-page.gtpl'})
export class SystemPage {
    readonly m = input.required<PrefsModel>();

    confirmReset(): void {
        const dialog = new Adw.AlertDialog({heading: 'Rétablir les réglages ?',
            body: 'Vos choix seront remplacés par les valeurs par défaut de l’extension.', default_response: 'cancel', close_response: 'cancel'});
        dialog.add_response('cancel', 'Annuler');
        dialog.add_response('reset', 'Rétablir');
        dialog.set_response_appearance('reset', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.connect('response', (_alert, response) => {
            if (response === 'reset')
                resetSettings(this.m().settings);
        });
        dialog.present(this.m().window);
    }
}
