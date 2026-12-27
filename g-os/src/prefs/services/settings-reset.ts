import Adw from 'gi://Adw';
import type Gio from 'gi://Gio';
import {SettingsBatch} from '../../common/services/settings-batch.ts';
import {SESSION_KEYS} from '../../core/models/profile.ts';
import type {PrefsModel} from '../models/model.ts';

/** Puts every key back to its default, except what g-os publishes about the session. */
export function resetSettings(settings: Gio.Settings): void {
    const batch = new SettingsBatch(settings);
    for (const key of settings.settings_schema.list_keys()) {
        if (!SESSION_KEYS.has(key) && settings.is_writable(key))
            batch.reset(key);
    }
    batch.apply();
}

/** Asks before putting every setting back to its default. */
export function confirmSettingsReset(m: PrefsModel): void {
    const dialog = new Adw.AlertDialog({heading: 'Rétablir les réglages ?',
        body: 'Vos choix seront remplacés par les valeurs par défaut de l’extension.', default_response: 'cancel', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('reset', 'Rétablir');
    dialog.set_response_appearance('reset', Adw.ResponseAppearance.DESTRUCTIVE);
    dialog.connect('response', (_alert, response) => {
        if (response === 'reset')
            resetSettings(m.settings);
    });
    dialog.present(m.window);
}
