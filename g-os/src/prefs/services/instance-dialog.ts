import Adw from 'gi://Adw';
import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {PrefsModel} from '../models/model.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';
import {InstanceEditor} from '../components/instance-editor.ts';
export {instanceChanges} from '../models/instance-changes.ts';

/** Edits one instance in a dialog; saved on "Enregistrer". */
export function editInstance(m: PrefsModel, model: WidgetManagerModel, target: Target, monitors: Monitor[], instance: WidgetInstance): void {
    const form = m.mount(InstanceEditor, {model, target, monitors, instance});
    const editor = new Adw.AlertDialog({heading: model.entry(instance.widget)?.manifest.name ?? instance.widget, extra_child: form.view.node,
        default_response: 'save', close_response: 'cancel'});
    editor.add_response('cancel', 'Annuler');
    editor.add_response('save', 'Enregistrer');
    editor.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    editor.connect('response', (_alert, response) => {
        if (response === 'save')
            model.update(instance.id, form.instance.changes());
    });
    editor.connect('closed', () => form.destroy());
    editor.present(m.window);
}
