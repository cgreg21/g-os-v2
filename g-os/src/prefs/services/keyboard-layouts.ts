import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop?version=4.0';
import {readKeyboards, type KeyboardLayouts} from '../../keyboards/models/keyboards.ts';
import type {PrefsModel} from '../models/model.ts';

export interface Layout {
    /** As "xkb:us+alt-intl". */
    readonly name: string;
    readonly title: string;
}

export interface KeyboardRow {
    readonly id: string;
    readonly title: string;
    readonly subtitle: string;
    readonly pointer: boolean;
    readonly selected: number;
}

/** The layouts of the session, in the order of the GNOME settings. */
export function sessionLayouts(): Layout[] {
    const names = new GnomeDesktop.XkbInfo();
    const sources = new Gio.Settings({schema_id: 'org.gnome.desktop.input-sources'}).get_value('sources').deepUnpack() as [string, string][];
    return sources.map(([type, id]) => {
        const [found, title] = type === 'xkb' ? names.get_layout_info(id) : [false, ''];
        return {name: `${type}:${id}`, title: found && title ? title : id};
    });
}

/** What a keyboard can be given: no layout of its own, then those of the session. */
export const layoutChoices = (layouts: readonly Layout[], pointer: boolean): string[] =>
    [pointer ? 'Ne rien changer' : 'La première de la liste', ...layouts.map(layout => layout.title)];

export function keyboardRows(m: PrefsModel, layouts: readonly Layout[]): KeyboardRow[] {
    const chosen = m.s['keyboard-layouts'] as KeyboardLayouts;
    return readKeyboards(m.s['keyboards-known']).map(({id, title, pointer}) => ({
        id, title, pointer,
        subtitle: pointer ? 'Aussi une souris, ou seulement une souris : à régler si vous tapez avec.' : '',
        selected: layouts.findIndex(layout => layout.name === chosen[id]) + 1,
    }));
}

/** Gives a keyboard its layout; without one, it has none of its own. */
export function chooseLayout(m: PrefsModel, id: string, layout: Layout | undefined): void {
    const {[id]: former, ...others} = m.s['keyboard-layouts'] as KeyboardLayouts;
    if (former !== layout?.name && m.writable('keyboard-layouts'))
        m.settings.set_value('keyboard-layouts', new GLib.Variant('a{ss}', layout ? {...others, [id]: layout.name} : others));
}
