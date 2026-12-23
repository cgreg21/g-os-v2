import Adw from 'gi://Adw';
import type {PrefsModel} from '../models/model.ts';
import type {Target} from '../models/widget-manager-model.ts';
import {WidgetCatalog} from '../components/widget-catalog.ts';
import {openDialog} from './dialog.ts';
import {importWidget} from './widget-import.ts';

/** Opens the catalog (widget-catalog.gtpl) to add widgets to a screen or to the Dock, with an import button and notifications. */
export function openCatalog(m: PrefsModel, target: Target, monitor: string): Adw.Dialog {
    const toasts = new Adw.ToastOverlay();
    const notify = (title: string) => toasts.add_toast(new Adw.Toast({title, use_markup: false}));
    const catalog = m.mount(WidgetCatalog, {m, target, monitor, notify});
    toasts.child = catalog.view.node;
    return openDialog(m, toasts, {
        title: 'Ajouter un widget', width: 860, height: 780, action: 'Terminé',
        tool: {icon: 'folder-download-symbolic', tooltip: 'Importer un dossier de widget', sensitive: m.writable('widget-catalog-revision'),
            run: () => importWidget(m.window, m.widgets, notify)},
        closed: () => catalog.destroy(),
    });
}
