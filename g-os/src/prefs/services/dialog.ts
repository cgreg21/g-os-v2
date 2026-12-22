import Adw from 'gi://Adw';
import type Gtk from 'gi://Gtk';
import type {PrefsModel} from '../models/model.ts';
import {Dialog, type DialogTool} from '../components/dialog.ts';
import {widenPage} from './page-width.ts';

export interface DialogOptions {
    readonly title: string;
    /** The label of the main button. */
    readonly action: string;
    /** Runs on the main button, then the dialog closes. */
    readonly accept?: () => void;
    /** A button in the place of "Annuler". */
    readonly tool?: DialogTool & {readonly run: () => void};
    readonly closed?: () => void;
    /** The tabs of the content: the content itself when it is a view stack. */
    readonly sections?: Adw.ViewStack;
    /** As large as the content by default. */
    readonly width?: number;
    readonly height?: number;
    /** The widget the dialog opens over: the preferences window by default. */
    readonly parent?: Gtk.Widget;
}

/** Opens `content` in the common dialog (dialog.gtpl). */
export function openDialog(m: PrefsModel, content: Gtk.Widget, options: DialogOptions): Adw.Dialog {
    const sections = options.sections ?? (content instanceof Adw.ViewStack ? content : null);
    widenPage(content);
    const view = m.mount(Dialog, {action: options.action, tool: options.tool ?? null, sections}, content);
    const dialog = new Adw.Dialog({title: options.title, content_width: options.width ?? -1, content_height: options.height ?? -1,
        child: view.view.node});
    view.instance.accepted.subscribe(() => {
        options.accept?.();
        dialog.close();
    });
    view.instance.toolClicked.subscribe(() => options.tool?.run());
    dialog.connect('closed', () => {
        dialog.child = null as any;
        view.destroy();
        options.closed?.();
    });
    dialog.present(options.parent ?? m.window);
    return dialog;
}
