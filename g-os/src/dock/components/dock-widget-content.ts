import {Component, input} from 'gnome-extension-framework/runtime';

/** The body of a built-in Dock widget: two lines of text (clock, date). */
@Component({selector: 'g-os-dock-widget-content', templateUrl: './dock-widget-content.gtpl'})
export class DockWidgetContent {
    readonly styleClass = input('');
    readonly width = input(0);
    readonly height = input(0);
}
