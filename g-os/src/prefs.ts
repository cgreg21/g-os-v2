import type Adw from 'gi://Adw';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {fillPreferences} from './prefs/services/window.js';

/**
 * The g-os preferences: one GEF component and GTPL template per section (prefs/components). The Shell shows the widgets
 * of a surface, or the configuration of one of them, through the `widget-manager-request` setting.
 */
export default class GOsPreferences extends ExtensionPreferences {
    async fillPreferencesWindow(window: Adw.PreferencesWindow) {
        const settings = this.getSettings();
        const model = fillPreferences(window, settings, this.path);
        const consumeRequest = () => {
            const request = settings.get_string('widget-manager-request');
            if (!request)
                return;
            settings.set_string('widget-manager-request', '');
            try {
                const value = JSON.parse(request);
                if (['desktop', 'dock', 'topbar'].includes(value.target))
                    model.showWidgets(value.target, value.monitor, value.instance);
            } catch {}
        };
        model.connect('changed::widget-manager-request', consumeRequest);
        consumeRequest();
    }
}
