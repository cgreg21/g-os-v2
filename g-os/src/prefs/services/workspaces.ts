import Adw from 'gi://Adw';
import {effect} from 'gnome-extension-framework/runtime';
import {
    newWorkspace, raised, readWorkspaces, withWorkspace, WORKSPACE_NAMES, type NamedWorkspace,
} from '../../common/models/workspace-names.ts';
import type {PrefsModel} from '../models/model.ts';
import {WorkspaceForm} from '../components/workspace-form.ts';
import {FORM_WIDTH} from './page-width.ts';

export const workspacesOf = (m: PrefsModel): NamedWorkspace[] => readWorkspaces(m.s[WORKSPACE_NAMES]);

const write = (m: PrefsModel, named: readonly NamedWorkspace[]): void => {
    m.s[WORKSPACE_NAMES] = JSON.stringify(named);
};

/** Names the next workspace (no `id`), or changes the name and the icon of one. */
export function editWorkspace(m: PrefsModel, id: number | null): void {
    const existing = workspacesOf(m).find(one => one.id === id);
    const form = m.mount(WorkspaceForm, {workspace: existing ?? newWorkspace(workspacesOf(m))});
    form.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: existing ? 'Modifier l’espace' : 'Nommer un espace', extra_child: form.view.node, close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', existing ? 'Enregistrer' : 'Ajouter');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    const stop = effect(() => dialog.set_response_enabled('save', form.instance.result().name !== ''));
    dialog.connect('response', (_dialog, response) => {
        if (response === 'save') write(m, withWorkspace(workspacesOf(m), form.instance.result()));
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
