import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import type {WidgetInstance} from '../../widget-system/models/instances.ts';
import type {PrefsModel} from '../models/model.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';
import {InstanceEditor} from '../components/instance-editor.ts';
export {instanceChanges} from '../models/instance-changes.ts';

/**
 * Edits one instance in a sheet-like dialog, as the macOS settings do: a header with "Annuler" on the left and the
 * blue "Enregistrer" on the right. The change is saved on "Enregistrer" only.
 */
export function editInstance(m: PrefsModel, model: WidgetManagerModel, target: Target, monitors: Monitor[], instance: WidgetInstance): void {
    const form = m.mount(InstanceEditor, {model, target, monitors, instance});
    const dialog = new Adw.Dialog({title: model.entry(instance.widget)?.manifest.name ?? instance.widget,
        content_width: 480, content_height: 620});
    const cancel = new Gtk.Button({label: 'Annuler'});
    const save = new Gtk.Button({label: 'Enregistrer', css_classes: ['suggested-action']});
    const header = new Adw.HeaderBar({show_start_title_buttons: false, show_end_title_buttons: false});
    header.pack_start(cancel);
    header.pack_end(save);
    const view = new Adw.ToolbarView({content: new Gtk.ScrolledWindow({child: form.view.node, vexpand: true,
        hscrollbar_policy: Gtk.PolicyType.NEVER}), top_bar_style: Adw.ToolbarStyle.FLAT});
    view.add_top_bar(header);
    dialog.child = view;
    cancel.connect('clicked', () => dialog.close());
    save.connect('clicked', () => {
        model.update(instance.id, form.instance.changes());
        dialog.close();
    });
    dialog.connect('closed', () => form.destroy());
    dialog.present(m.window);
}
