import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** Shown in place of a widget that failed to start. */
@Component({selector: 'g-os-widget-error', templateUrl: './widget-error.gtpl'})
export class WidgetError {
    readonly message = input('');
}

export function createWidgetError(message: string): St.BoxLayout {
    const view = mountShellView(WidgetError, {message});
    return view.view.node as St.BoxLayout;
}
