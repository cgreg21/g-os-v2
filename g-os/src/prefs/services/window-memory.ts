import Adw from 'gi://Adw';
import GioUnix from 'gi://GioUnix';
import type {PrefsModel} from '../models/model.ts';
import {AppChecklist} from '../components/app-checklist.ts';
import {FORM_WIDTH} from './page-width.ts';

const IGNORED = 'window-memory-ignored';

/** The names of the applications whose place is not kept. */
export function ignoredApps(m: PrefsModel): string {
    const names = (m.s[IGNORED] as string[]).map(id => GioUnix.DesktopAppInfo.new(id)?.get_display_name() ?? id.replace(/\.desktop$/, ''));
    return names.sort((first, second) => first.localeCompare(second)).join(', ');
}

export function chooseIgnoredApps(m: PrefsModel): void {
    const selected = new Set(m.s[IGNORED] as string[]);
    const list = m.mount(AppChecklist, {selected});
    list.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: 'Applications à ignorer', body: 'Elles s’ouvriront là où GNOME les place.',
        extra_child: list.view.node, default_response: 'save', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', 'Enregistrer');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    dialog.connect('response', (_dialog, response) => {
        if (response === 'save')
            m.s[IGNORED] = [...selected];
    });
    dialog.connect('closed', () => list.destroy());
    dialog.present(m.window);
}
