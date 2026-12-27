import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {collapsibleItems, setCollapsedItem} from '../services/panel-collapse-items.ts';

/** The top bar items placed before the arrow, which folds them: g-os indicators and items detected by the Shell. */
@Component({selector: 'g-os-panel-collapse', templateUrl: './panel-collapse.gtpl'})
export class PanelCollapse {
    readonly m = input.required<PrefsModel>();
    readonly key = 'panel-layout';

    items(): {id: string; title: string; selected: boolean}[] {
        return collapsibleItems(this.m().s[this.key] as string[], this.m().s['panel-collapse-detected'] as Record<string, string>);
    }

    toggle(id: string, active: boolean): void {
        setCollapsedItem(this.m(), this.key, id, active);
    }
}
