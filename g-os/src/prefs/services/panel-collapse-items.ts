import {isCollapsiblePanelItem} from '../../panel/models/panel-collapse.ts';
import {COLLAPSIBLE_PANEL_INDICATORS} from '../../panel/models/panel-indicator-registry.ts';
import type {PrefsModel} from '../models/model.ts';

/** The collapsible items, the g-os indicators first, then the ones the Shell detected; each with its title. */
export function collapsibleItems(selected: string[], detected: Record<string, string>): {id: string; title: string; selected: boolean}[] {
    const chosen = new Set(selected);
    const titles = new Map<string, string>(COLLAPSIBLE_PANEL_INDICATORS.map(({id, title}) => [id, title]));
    for (const id of [...Object.keys(detected), ...chosen]) {
        if (isCollapsiblePanelItem(id) && !titles.has(id))
            titles.set(id, detected[id] || id);
    }
    return [...titles].map(([id, title]) => ({id, title, selected: chosen.has(id)}));
}

/** Adds or removes an item from the collapsed ones, unless the setting is not writable. */
export function setCollapsedItem(m: PrefsModel, key: string, id: string, active: boolean): void {
    if (!m.writable(key))
        return;
    const current = (m.s[key] as string[]).filter(value => value !== id);
    m.s[key] = active ? [...new Set([...current, id])] : current;
}
