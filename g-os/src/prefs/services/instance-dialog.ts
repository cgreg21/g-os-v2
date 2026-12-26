import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {PrefsModel} from '../models/model.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';
import {InstanceEditor} from '../components/instance-editor.ts';
import {openDialog} from './dialog.ts';
export {instanceChanges} from '../models/instance-changes.ts';

/** Edits one instance in a dialog. The change is saved on "Enregistrer" only. */
export function editInstance(m: PrefsModel, model: WidgetManagerModel, target: Target, monitors: Monitor[], instance: WidgetInstance): void {
    // A face may have been added since the window was opened.
    model.reload();
    const form = m.mount(InstanceEditor, {model, target, monitors, instance});
    openDialog(m, form.view.node, {
        title: model.entry(instance.widget)?.manifest.name ?? instance.widget, width: 720, height: 780,
        action: 'Enregistrer', accept: () => model.update(instance.id, form.instance.changes()),
        closed: () => form.destroy(),
    });
}
