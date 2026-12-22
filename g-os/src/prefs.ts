import Adw from 'gi://Adw';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import type {PrefsModel, WidgetTarget} from './prefs/models/model.js';
import {fillPreferences} from './prefs/services/window.js';

/**
 * The g-os preferences: one GEF component and GTPL template per page (prefs/components). The Shell opens the
 * widget manager through the `widget-manager-request` setting.
 */
export default class GOsPreferences extends ExtensionPreferences {
    async fillPreferencesWindow(window: Adw.PreferencesWindow) {
        const settings = this.getSettings();
        let manager: Adw.Dialog | null = null;
        // eslint-disable-next-line prefer-const -- assigned once the pages exist; used by openWidgetManager.
        let model: PrefsModel;
        const openWidgetManager = (target: WidgetTarget, monitor: string | null = null, instance: string | null = null) => {
            import('./prefs/services/manager-dialog.js').then(module => {
                manager?.close();
                manager = module.openWidgetManager(model, target, monitor, instance);
            }).catch(error => {
                const dialog = new Adw.AlertDialog({heading: 'Gestionnaire de widgets indisponible', body: String(error?.message ?? error)});
                dialog.add_response('close', 'Fermer');
                dialog.present(window);
            });
        };
        model = fillPreferences(window, settings, this.path, openWidgetManager);
        const consumeRequest = () => {
            const request = settings.get_string('widget-manager-request');
            if (!request)
                return;
            settings.set_string('widget-manager-request', '');
            try {
                const value = JSON.parse(request);
                if (['desktop', 'dock', 'topbar'].includes(value.target))
                    openWidgetManager(value.target, value.monitor, value.instance);
            } catch {}
        };
        model.connect('changed::widget-manager-request', consumeRequest);
        consumeRequest();
    }
}
