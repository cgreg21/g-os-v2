import type St from 'gi://St';
import {Component} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** What hides a screen while it changes: its picture of before and the one of after, in a frame that may turn. Its owner moves them. */
@Component({selector: 'g-os-screen-cover', templateUrl: './screen-cover.gtpl'})
export class ScreenCover {}

export function createScreenCover() {
    const view = mountShellView(ScreenCover);
    return {cover: view.view.node as St.Widget, ...view.refs<{frame: St.Widget; before: St.Widget; after: St.Widget}>()};
}
