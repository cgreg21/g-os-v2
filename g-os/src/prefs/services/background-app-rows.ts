import type Gtk from 'gi://Gtk';
import {symbolicIconNames} from '../../panel/models/background-app-icon-settings.ts';
import {AUTOMATIC_ICON, stringList} from './host.ts';

export interface BackgroundAppRow {
    id: string;
    name: string;
    override: string;
    names: string[];
    model: Gtk.StringList;
    selected: number;
}

/** One row per application running in the background, sorted by id, with the icons it may take. */
export function backgroundAppRows(detected: Record<string, string>, overrides: Record<string, string>, themeNames: string[]): BackgroundAppRow[] {
    return Object.entries(detected).sort(([first], [second]) => first.localeCompare(second)).map(([id, name]) => {
        const override = overrides[id] || '';
        const names = [AUTOMATIC_ICON, ...symbolicIconNames(themeNames, override)];
        return {id, name: name || id, override, names, model: stringList(names), selected: override ? names.indexOf(override) : 0};
    });
}
