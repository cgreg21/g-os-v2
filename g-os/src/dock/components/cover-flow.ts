import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The images of a Dock folder, one in front and the others turned on each side, with the name of the first. The pictures go in `stage`. */
@Component({selector: 'g-os-cover-flow', templateUrl: './cover-flow.gtpl'})
export class CoverFlow {
    readonly width = input(0);
    readonly height = input(0);
    readonly textSize = input(13);
    readonly name = signal('');
    readonly detail = signal('');
}

export function createCoverFlow(size: {width: number; height: number; textSize: number}) {
    const view = mountShellView(CoverFlow, size);
    return {box: view.view.node as St.BoxLayout, name: view.instance.name, detail: view.instance.detail, ...view.refs<{stage: St.Widget}>()};
}
