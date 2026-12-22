import Adw from 'gi://Adw';
import type {PrefsModel} from '../models/model.ts';
import {WidgetManagerModel, type Target} from '../models/widget-manager-model.ts';
import {WidgetManager} from '../components/manager.ts';
import {openDialog} from './dialog.ts';
import {importWidget} from './widget-import.ts';

/** Opens the widget manager (manager.gtpl) in a dialog with an import button and notifications. */
export function openWidgetManager(m: PrefsModel, target: Target, requestedMonitor: string | null = null): Adw.Dialog {
    const model = new WidgetManagerModel(m.settings, m.path);
    const toasts = new Adw.ToastOverlay();
    const notify = (title: string) => toasts.add_toast(new Adw.Toast({title}));
    const manager = m.mount(WidgetManager, {m, model, target, requestedMonitor, notify});
    toasts.child = manager.view.node;
    const reload = () => manager.instance.reload();
    const revision = m.settings.connect('changed::widget-catalog-revision', reload);
    return openDialog(m, toasts, {
        title: target === 'desktop' ? 'Widgets du bureau' : 'Widgets du Dock', width: 920, height: 780,
        action: 'Terminé',
        tool: {icon: 'folder-download-symbolic', tooltip: 'Importer un dossier de widget', sensitive: m.writable('widget-catalog-revision'),
            run: () => importWidget(m.window, model, notify, reload)},
        closed: () => {
            m.settings.disconnect(revision);
            manager.destroy();
        },
    });
}
