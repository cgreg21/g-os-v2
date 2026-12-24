import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {effect} from 'gnome-extension-framework/runtime';
import {toGioIcon} from 'gnome-extension-framework/ui';
import {targetName, type Launcher, type LauncherKind} from '../../common/models/launchers.ts';
import {LauncherForm} from '../components/launcher-form.ts';
import type {PrefsModel} from '../models/model.ts';
import {chooseApp} from './choose-app.ts';
import {chooseFolder} from './choose-folder.ts';
import {installedApp} from './installed-apps.ts';
import {FORM_WIDTH} from './page-width.ts';

export interface LauncherLook {
    readonly name: string;
    /** What it opens, under its name. */
    readonly detail: string;
    readonly icon: Gio.Icon;
}

const KIND_ICONS: Record<Exclude<LauncherKind, 'app'>, string> = {folder: 'folder', site: 'web-browser', command: 'utilities-terminal'};
/** The titles of the dialogs, for a new launcher and for one that is there. */
const HEADINGS: Record<LauncherKind, [string, string]> = {
    app: ['Nouvelle application', 'Modifier l’application'], folder: ['Nouveau dossier', 'Modifier le dossier'],
    site: ['Nouveau site', 'Modifier le site'], command: ['Nouvelle commande', 'Modifier la commande'],
};

/** What a launcher looks like when it has neither a name nor an icon of its own. */
export function defaultLook({kind, target}: Pick<Launcher, 'kind' | 'target'>): LauncherLook {
    if (kind === 'app') {
        const {name, icon, installed} = installedApp(target);
        return {name, detail: installed ? 'Application' : 'Application introuvable', icon};
    }
    const detail = kind === 'folder' ? Gio.File.new_for_uri(target).get_parse_name() : target;
    return {name: targetName({kind, target}), detail: detail ?? target, icon: Gio.ThemedIcon.new(KIND_ICONS[kind])};
}

export function launcherLook(launcher: Launcher): LauncherLook {
    const look = defaultLook(launcher);
    return {...look, name: launcher.name || look.name, icon: launcher.icon ? toGioIcon(Gio, launcher.icon) : look.icon};
}

/** Edits a launcher in a dialog; one without a target is a new one. */
export function editLauncher(m: PrefsModel, launcher: Launcher, save: (launcher: Launcher) => void): void {
    const isNew = !launcher.target;
    const form = m.mount(LauncherForm, {m, launcher});
    form.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: HEADINGS[launcher.kind][isNew ? 0 : 1], extra_child: form.view.node,
        default_response: 'save', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', isNew ? 'Ajouter' : 'Enregistrer');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    const stop = effect(() => dialog.set_response_enabled('save', form.instance.result().target !== ''));
    dialog.connect('response', (_dialog, response) => {
        if (response === 'save') save(form.instance.result());
    });
    dialog.connect('closed', () => {
        stop();
        form.destroy();
    });
    dialog.present(m.window);
}

/** Asks what to open, in the way that suits its kind. */
export function newLauncher(m: PrefsModel, kind: LauncherKind, add: (launcher: Launcher) => void): void {
    const found = (target: string) => add({kind, target, name: '', icon: ''});
    if (kind === 'app') chooseApp(m, 'Ajouter une application', found);
    else if (kind === 'folder') chooseFolder(m, 'Ajouter un dossier', found);
    else editLauncher(m, {kind, target: '', name: '', icon: ''}, add);
}
