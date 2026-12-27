import {isCollapsiblePanelItem} from '../../panel/models/panel-collapse.ts';
import {foldableIds, placeByArrow, wholeLayout} from '../../panel/models/panel-fold.ts';
import {COLLAPSIBLE_PANEL_INDICATORS} from '../../panel/models/panel-indicator-registry.ts';
import type {PrefsModel} from '../models/model.ts';

/** The items the arrow can fold, the g-os indicators first, then the ones the Shell detected; each with its title. */
export function collapsibleItems(layout: readonly string[], detected: Record<string, string>): {id: string; title: string; selected: boolean}[] {
    const folded = new Set(foldableIds(wholeLayout(layout)));
    const titles = new Map<string, string>(COLLAPSIBLE_PANEL_INDICATORS.map(({id, title}) => [id, title]));
    for (const id of [...Object.keys(detected), ...folded]) {
        // A widget that is gone keeps its place in the layout for a while.
        if (isCollapsiblePanelItem(id) && !titles.has(id) && (detected[id] || !id.startsWith('widget-')))
            titles.set(id, detected[id] || id);
    }
    return [...titles].map(([id, title]) => ({id, title, selected: folded.has(id)}));
}

/** Places an item before the arrow, or after it, unless the setting is not writable. */
export function setCollapsedItem(m: PrefsModel, key: string, id: string, active: boolean): void {
    if (!m.writable(key))
        return;
    const layout = wholeLayout(m.s[key] as string[], [id]);
    if (foldableIds(layout).includes(id) !== active)
        m.s[key] = placeByArrow(layout, [id], active);
}
