import type St from 'gi://St';
import type Clutter from 'gi://Clutter';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import {DockWidgetContent} from './dock-widget-content.ts';

/**
 * The Dock button of a widget. Its viewport places the body freely: the body is turned on a vertical Dock and
 * scaled to fit (see _fitDockContent).
 */
@Component({selector: 'g-os-dock-widget-frame', templateUrl: './dock-widget-frame.gtpl'})
export class DockWidgetFrame {
    readonly accessibleName = input('');
    readonly width = input(0);
    readonly height = input(0);
    readonly parts = {button: null as St.Button | null, viewport: null as St.Widget | null};
    readonly refs = {
        button: (button: St.Button) => { this.parts.button = button; },
        viewport: (viewport: St.Widget) => { this.parts.viewport = viewport; },
    };
}

/** A widget button of the given size with `body` in its viewport. */
export function createDockWidgetFrame(body: Clutter.Actor, inputs: {accessibleName: string; width: number; height: number}) {
    const view = mountShellView(DockWidgetFrame, inputs);
    view.instance.parts.viewport!.add_child(body);
    return view.instance.parts as {button: St.Button & Record<string, any>; viewport: St.Widget};
}

/** The body of a built-in widget: two lines of text. */
export function createDockWidgetContent(inputs: {styleClass: string; width: number; height: number}) {
    const view = mountShellView(DockWidgetContent, inputs);
    return view.instance.parts as {content: St.BoxLayout; primary: St.Label | null; secondary: St.Label | null};
}
