import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';

/** The body of a built-in Dock widget: two lines of text (clock, date). */
@Component({selector: 'g-os-dock-widget-content', templateUrl: './dock-widget-content.gtpl'})
export class DockWidgetContent {
    readonly styleClass = input('');
    readonly width = input(0);
    readonly height = input(0);
    readonly parts = {content: null as St.BoxLayout | null, primary: null as St.Label | null, secondary: null as St.Label | null};
    readonly refs = {
        content: (box: St.BoxLayout) => { this.parts.content = box; },
        primary: (label: St.Label) => { this.parts.primary = label; },
        secondary: (label: St.Label) => { this.parts.secondary = label; },
    };
}
