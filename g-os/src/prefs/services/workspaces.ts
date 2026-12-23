import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {effect} from 'gnome-extension-framework/runtime';
import {APP_RULES, readRules} from '../../common/models/app-rules.ts';
import {
    MAX_WORKSPACES, movedNumbers, newWorkspace, raised, readWorkspaces, withWorkspace, WORKSPACE_NAMES, type NamedWorkspace,
} from '../../common/models/workspace-names.ts';
import {readLayouts, SAVED_LAYOUTS} from '../../tiling/models/window-layouts.ts';
import {readPlaces, WINDOW_PLACES} from '../../window-memory/models/window-places.ts';
import type {PrefsModel} from '../models/model.ts';
import {WorkspaceForm} from '../components/workspace-form.ts';
import {choosePicture, picturesFolder} from './style-pictures.ts';
import {FORM_WIDTH} from './page-width.ts';

export const workspacesOf = (m: PrefsModel): NamedWorkspace[] => readWorkspaces(m.s[WORKSPACE_NAMES]);

/** The applications pinned in the Dock of the workspaces that have no own ones: the favourites of GNOME. */
const ordinaryApps = (): string[] => new Gio.Settings({schema_id: 'org.gnome.shell'}).get_strv('favorite-apps');

/** Writes the names. What was set for a workspace by its number follows it to its new place. */
function write(m: PrefsModel, named: readonly NamedWorkspace[]): void {
    const place = movedNumbers(workspacesOf(m), named);
    const moved = <Item extends {readonly workspace: number}>(item: Item): Item => ({...item, workspace: place(item.workspace)});
    m.s[WORKSPACE_NAMES] = JSON.stringify(named);
    if (Array.from({length: MAX_WORKSPACES}, (_, index) => index + 1).every(number => place(number) === number)) return;
    m.s[APP_RULES] = JSON.stringify(readRules(m.s[APP_RULES]).map(moved));
    m.s[SAVED_LAYOUTS] = JSON.stringify(readLayouts(m.s[SAVED_LAYOUTS]).map(moved));
    m.s[WINDOW_PLACES] = JSON.stringify(Object.fromEntries(Object.entries(readPlaces(m.s[WINDOW_PLACES])).map(([app, one]) => [app, moved(one)])));
}

/** Names the next workspace (no `id`), or changes the name and the icon of one. */
export function editWorkspace(m: PrefsModel, id: number | null): void {
    const existing = workspacesOf(m).find(one => one.id === id);
    const form = m.mount(WorkspaceForm, {workspace: existing ?? newWorkspace(workspacesOf(m))});
    form.view.node.set_size_request(FORM_WIDTH, -1);
    form.instance.choosePicture.subscribe(() => choosePicture(m, picturesFolder(form.instance.picture.get()), uri => form.instance.picture.set(uri)));
    const dialog = new Adw.AlertDialog({heading: existing ? 'Modifier l’espace' : 'Nommer un espace', extra_child: form.view.node, close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', existing ? 'Enregistrer' : 'Ajouter');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    const stop = effect(() => dialog.set_response_enabled('save', form.instance.result().name !== ''));
    dialog.connect('response', (_dialog, response) => {
        if (response !== 'save') return;
        const before = workspacesOf(m);
        const result = form.instance.result();
        // Read again: applications may have been pinned while the dialog was open.
        const apps = before.find(one => one.id === result.id)?.apps ?? null;
        write(m, withWorkspace(before, {...result, apps: form.instance.ownApps.get() ? apps ?? ordinaryApps() : null}));
        if (apps && !form.instance.ownApps.get()) m.notify(`Dock ordinaire dans « ${result.name} »`, () => write(m, before));
    });
    dialog.connect('closed', () => {
        stop();
        form.destroy();
    });
    dialog.present(m.window);
}

export function raiseWorkspace(m: PrefsModel, id: number): void {
    write(m, raised(workspacesOf(m), id));
}

/** Removes a name; "Annuler" puts it back in its place. */
export function removeWorkspace(m: PrefsModel, id: number): void {
    const before = workspacesOf(m);
    write(m, before.filter(one => one.id !== id));
    m.notify(`Nom retiré : ${before.find(one => one.id === id)?.name ?? ''}`, () => write(m, before));
}
