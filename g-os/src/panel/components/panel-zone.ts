import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/**
 * A zone of the bar (left, center, right): the items go in its content. Expanding spacers on the open sides
 * keep the edge groups at the edges and the center group screen-centered.
 */
@Component({selector: 'g-os-panel-zone', templateUrl: './panel-zone.gtpl'})
export class PanelZone {
    readonly group = input('left');
}

/** Mounts a zone; destroying it destroys the view. */
export function createPanelZone(group: string): {zone: St.BoxLayout; content: St.BoxLayout} {
    return mountShellView(PanelZone, {group}).refs();
}
