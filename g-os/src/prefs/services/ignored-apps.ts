import Adw from 'gi://Adw';
import type {PrefsModel} from '../models/model.ts';
import {AppChecklist} from '../components/app-checklist.ts';
import {installedApp} from './installed-apps.ts';
import {FORM_WIDTH} from './page-width.ts';

/** The names of the applications that a feature ignores; `key` is its list. */
export function ignoredApps(m: PrefsModel, key: string): string {
    const names = (m.s[key] as string[]).map(id => installedApp(id).name);
    return names.sort((first, second) => first.localeCompare(second)).join(', ');
}

/** Chooses them; `effect` says what becomes of them. */
export function chooseIgnoredApps(m: PrefsModel, key: string, effect: string): void {
    const selected = new Set(m.s[key] as string[]);
    const list = m.mount(AppChecklist, {selected});
    list.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: 'Applications à ignorer', body: effect,
        extra_child: list.view.node, default_response: 'save', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', 'Enregistrer');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    dialog.connect('response', (_dialog, response) => {
        if (response === 'save')
            m.s[key] = [...selected];
    });
    dialog.connect('closed', () => list.destroy());
    dialog.present(m.window);
}
