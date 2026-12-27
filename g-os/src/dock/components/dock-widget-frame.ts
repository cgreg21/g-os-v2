import type St from 'gi://St';
import type Clutter from 'gi://Clutter';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/**
 * The Dock button of a widget. Its viewport places the body freely: the body is turned on a vertical Dock and
 * scaled to fit (see _fitDockContent). Behind it, the highlight of the pointer.
 */
@Component({selector: 'g-os-dock-widget-frame', templateUrl: './dock-widget-frame.gtpl'})
export class DockWidgetFrame {
    readonly accessibleName = input('');
    readonly width = input(0);
    readonly height = input(0);
}

/** A widget button of the given size with `body` in its viewport. */
export function createDockWidgetFrame(body: Clutter.Actor, inputs: {accessibleName: string; width: number; height: number}) {
    const view = mountShellView(DockWidgetFrame, inputs);
    const parts = view.refs<{button: St.Button & Record<string, any>; viewport: St.Widget; highlight: St.Widget}>();
    parts.button.dockHighlight = parts.highlight;
    parts.viewport.add_child(body);
    return parts;
}
