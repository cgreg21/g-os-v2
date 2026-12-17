import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import type {PrefsModel} from '../models/model.ts';
import {WidgetManagerModel, type Target} from '../models/widget-manager-model.ts';
import {WidgetManager} from '../components/manager.ts';
import {importWidget} from './widget-import.ts';

/** Opens the widget manager (manager.gtpl) in a dialog with an import button and notifications. */
export function openWidgetManager(m: PrefsModel, target: Target, requestedMonitor: string | null = null): Adw.Dialog {
    const model = new WidgetManagerModel(m.settings, m.path);
    const toasts = new Adw.ToastOverlay();
    const notify = (title: string) => toasts.add_toast(new Adw.Toast({title}));
    const manager = m.mount(WidgetManager, {m, model, target, requestedMonitor, notify});
    toasts.child = new Gtk.ScrolledWindow({child: manager.view.node, vexpand: true, hscrollbar_policy: Gtk.PolicyType.NEVER});
    const header = new Adw.HeaderBar();
    const importButton = new Gtk.Button({icon_name: 'folder-download-symbolic', tooltip_text: 'Importer un dossier de widget',
        sensitive: m.writable('widget-catalog-revision')});
    importButton.connect('clicked', () => importWidget(m.window, model, notify, () => manager.instance.reload()));
    header.pack_start(importButton);
    const body = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL});
    body.append(header);
    body.append(toasts);
    const dialog = new Adw.Dialog({title: target === 'desktop' ? 'Configuration des widgets du bureau' : 'Gestion des widgets du Dock',
        content_width: 760, content_height: 640, child: body});
    const revision = m.settings.connect('changed::widget-catalog-revision', () => manager.instance.reload());
    dialog.connect('closed', () => {
        m.settings.disconnect(revision);
        manager.destroy();
    });
    dialog.present(m.window);
    return dialog;
}
