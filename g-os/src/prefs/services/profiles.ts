import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {errorMessage} from 'gnome-extension-framework/runtime';
import {cleanName, type Profile, type ProfileContent} from '../../core/models/profile.ts';
import type {PrefsModel} from '../models/model.ts';
import type {RowAction} from './row-menu.ts';

/** Runs a change of the files, and shows its error. */
function attempt(m: PrefsModel, run: () => void): void {
    try {
        run();
    } catch (error) {
        m.notify(errorMessage(error));
    }
}

/** Asks for the name of a profile. A name already taken is refused. */
function askName(m: PrefsModel, heading: string, accept: string, initial: string, onName: (name: string) => void): void {
    const entry = new Adw.EntryRow({title: 'Nom du profil', text: initial, activates_default: true});
    const list = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.NONE, css_classes: ['boxed-list']});
    list.append(entry);
    const dialog = new Adw.AlertDialog({heading, extra_child: list, default_response: 'accept', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('accept', accept);
    dialog.set_response_appearance('accept', Adw.ResponseAppearance.SUGGESTED);
    const taken = m.profiles.all().map(({name}) => name);
    const check = (): void => {
        const name = cleanName(entry.text);
        const used = taken.includes(name) && name !== initial;
        entry.title = used ? 'Ce nom est déjà pris' : 'Nom du profil';
        dialog.set_response_enabled('accept', name !== '' && name !== initial && !used);
    };
    entry.connect('changed', check);
    check();
    dialog.connect('response', (_dialog, response) => {
        if (response === 'accept')
            attempt(m, () => onName(cleanName(entry.text)));
    });
    dialog.present(m.window);
    entry.grab_focus();
}

export function saveProfile(m: PrefsModel): void {
    askName(m, 'Enregistrer la configuration', 'Enregistrer', '', name => {
        m.profiles.add(m.profiles.snapshot(name));
        m.notify(`Profil enregistré : ${name}`);
    });
}

/** Applies a profile; "Annuler" gives the previous configuration back. */
export function applyProfile(m: PrefsModel, profile: Profile): void {
    attempt(m, () => {
        const before = m.profiles.snapshot('');
        const ignored = m.profiles.apply(profile);
        m.notify(`Profil appliqué : ${profile.name}${ignored > 0 ? ` (${ignored} réglages ignorés)` : ''}`, () => attempt(m, () => m.profiles.apply(before)));
    });
}

function removeProfile(m: PrefsModel, profile: Profile): void {
    attempt(m, () => {
        m.profiles.remove(profile);
        m.notify(`Profil supprimé : ${profile.name}`, () => attempt(m, () => m.profiles.write(profile)));
    });
}

function replaceProfile(m: PrefsModel, profile: Profile): void {
    attempt(m, () => {
        m.profiles.write({...profile, settings: m.profiles.snapshot('').settings});
        m.notify(`Profil mis à jour : ${profile.name}`, () => attempt(m, () => m.profiles.write(profile)));
    });
}

export function exportProfile(m: PrefsModel, profile: ProfileContent): void {
    const name = `${profile.name.replaceAll('/', '-')}.json`;
    new Gtk.FileDialog({title: 'Exporter la configuration', initial_name: name}).save(m.window, null, (source: any, result) => {
        let file: Gio.File;
        try {
            file = source.save_finish(result);
        } catch {
            return;
        }
        attempt(m, () => {
            m.profiles.store.export(profile, file);
            m.notify(`Configuration exportée : ${file.get_basename()}`);
        });
    });
}

export function exportCurrent(m: PrefsModel): void {
    exportProfile(m, m.profiles.snapshot(`g-os ${GLib.DateTime.new_now_local().format('%Y-%m-%d')}`));
}

/** Adds the file to the profiles. The configuration does not change until the profile is applied. */
export function importFile(m: PrefsModel, file: Gio.File): void {
    attempt(m, () => m.notify(`Profil importé : ${m.profiles.add(m.profiles.store.read(file)).name}`));
}

export function importProfile(m: PrefsModel): void {
    const filter = new Gtk.FileFilter({name: 'Sauvegardes de g-os', suffixes: ['json']});
    new Gtk.FileDialog({title: 'Importer une configuration', default_filter: filter}).open(m.window, null, (source: any, result) => {
        let file: Gio.File;
        try {
            file = source.open_finish(result);
        } catch {
            return;
        }
        importFile(m, file);
    });
}

/** The "⋯" menu of a profile. */
export function profileActions(m: PrefsModel, profile: Profile): RowAction[] {
    return [
        {label: 'Remplacer par la configuration actuelle', run: () => replaceProfile(m, profile)},
        {label: 'Renommer…', run: () => askName(m, 'Renommer le profil', 'Renommer', profile.name, name => m.profiles.write({...profile, name}))},
        {label: 'Exporter…', run: () => exportProfile(m, profile)},
        {label: 'Supprimer', run: () => removeProfile(m, profile), separator: true},
    ];
}
