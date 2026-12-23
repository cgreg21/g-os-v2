import Adw from 'gi://Adw';
import {AppChooser} from '../components/app-chooser.ts';
import type {PrefsModel} from '../models/model.ts';
import {FORM_WIDTH} from './page-width.ts';

/** Asks for one of the installed applications; `chosen` receives its desktop file once the dialog has left. */
export function chooseApp(m: PrefsModel, heading: string, chosen: (app: string) => void): void {
    const list = m.mount(AppChooser, {});
    list.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading, extra_child: list.view.node, close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    let picked = '';
    list.instance.pick.subscribe(app => {
        picked = app;
        dialog.close();
    });
    dialog.connect('closed', () => {
        list.destroy();
        if (picked) chosen(picked);
    });
    dialog.present(m.window);
}
