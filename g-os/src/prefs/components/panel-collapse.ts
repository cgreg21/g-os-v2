import {Component, input} from 'gnome-extension-framework/runtime';
import {isCollapsiblePanelItem} from '../../panel/models/panel-collapse.ts';
import {COLLAPSIBLE_PANEL_INDICATORS} from '../../panel/models/panel-indicator-registry.ts';
import type {PrefsModel} from '../models/model.ts';

/** The top bar items that the chevron hides: g-os indicators and items detected by the Shell. */
@Component({selector: 'g-os-panel-collapse', templateUrl: './panel-collapse.gtpl'})
export class PanelCollapse {
    readonly m = input.required<PrefsModel>();
    readonly key = 'panel-collapse-items';

    private selection(): string[] {
        return (this.m().s[this.key] as string[]).filter(isCollapsiblePanelItem);
    }

    items(): {id: string; title: string; selected: boolean}[] {
        const selected = new Set(this.selection());
        const detected = this.m().s['panel-collapse-detected'] as Record<string, string>;
        const titles = new Map<string, string>(COLLAPSIBLE_PANEL_INDICATORS.map(({id, title}) => [id, title]));
        for (const id of [...Object.keys(detected), ...selected]) {
            if (isCollapsiblePanelItem(id) && !titles.has(id))
                titles.set(id, detected[id] || id);
        }
        return [...titles].map(([id, title]) => ({id, title, selected: selected.has(id)}));
    }

    toggle(id: string, active: boolean): void {
        if (!this.m().writable(this.key))
            return;
        const current = (this.m().s[this.key] as string[]).filter(value => value !== id);
        this.m().s[this.key] = active ? [...new Set([...current, id])] : current;
    }
}
