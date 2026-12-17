import {Component, input} from 'gnome-extension-framework/runtime';
import {isCollapsiblePanelItem} from '../../panel/models/panel-collapse.ts';
import type {PrefsModel} from '../models/model.ts';
import {collapsibleItems, setCollapsedItem} from '../services/panel-collapse-items.ts';

/** The top bar items that the chevron hides: g-os indicators and items detected by the Shell. */
@Component({selector: 'g-os-panel-collapse', templateUrl: './panel-collapse.gtpl'})
export class PanelCollapse {
    readonly m = input.required<PrefsModel>();
    readonly key = 'panel-collapse-items';

    private selection(): string[] {
        return (this.m().s[this.key] as string[]).filter(isCollapsiblePanelItem);
    }

    items(): {id: string; title: string; selected: boolean}[] {
        return collapsibleItems(this.selection(), this.m().s['panel-collapse-detected'] as Record<string, string>);
    }

    toggle(id: string, active: boolean): void {
        setCollapsedItem(this.m(), this.key, id, active);
    }
}
