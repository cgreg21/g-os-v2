import type St from 'gi://St';
import {Component} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The place of a bar item that can fold away: the item moves in and out of it. */
@Component({selector: 'g-os-collapse-slot', templateUrl: './collapse-slot.gtpl'})
export class CollapseSlot {}

export function createCollapseSlot(): St.Bin {
    const view = mountShellView(CollapseSlot, {});
    const slot = view.view.node as St.Bin;
    return slot;
}
