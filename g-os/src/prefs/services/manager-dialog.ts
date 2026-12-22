import Adw from 'gi://Adw';
import type {PrefsModel} from '../models/model.ts';
import {WidgetManagerModel, type Target} from '../models/widget-manager-model.ts';
import {WidgetManager} from '../components/manager.ts';
import {openDialog} from './dialog.ts';
import {importWidget} from './widget-import.ts';

const TITLES: Record<Target, string> = {desktop: 'Widgets du bureau', dock: 'Widgets du Dock', topbar: 'Widgets de la barre'};

/**
 * Opens the widget manager (manager.gtpl) in a dialog with an import button and notifications, and the configuration
 * of one widget above it when its instance is given.
 */
export function openWidgetManager(m: PrefsModel, target: Target, requestedMonitor: string | null = null,
    instanceId: string | null = null): Adw.Dialog {
    const model = new WidgetManagerModel(m.settings, m.path);
    const toasts = new Adw.ToastOverlay();
    const notify = (title: string) => toasts.add_toast(new Adw.Toast({title}));
    const manager = m.mount(WidgetManager, {m, model, target, requestedMonitor, notify});
    const sections = manager.view.node as Adw.ViewStack;
    toasts.child = sections;
    const reload = () => manager.instance.reload();
    const revision = m.settings.connect('changed::widget-catalog-revision', reload);
    const dialog = openDialog(m, toasts, {
        title: TITLES[target], width: 920, height: 780, sections,
        action: 'Terminé',
        tool: {icon: 'folder-download-symbolic', tooltip: 'Importer un dossier de widget', sensitive: m.writable('widget-catalog-revision'),
            run: () => importWidget(m.window, model, notify, reload)},
        closed: () => {
            m.settings.disconnect(revision);
            manager.destroy();
        },
    });
    const instance = model.instances().find(({id}) => id === instanceId);
    if (instance) manager.instance.edit(instance);
    return dialog;
}
