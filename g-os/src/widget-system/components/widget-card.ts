import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {regular} from '../services/regular-icon.ts';

/** The frame of a utility widget: a header (on the desktop only, it is the drag handle) above its body. */
@Component({selector: 'g-os-widget-card', templateUrl: './widget-card.gtpl'})
export class WidgetCard {
    readonly widget = input('');
    readonly target = input<'desktop' | 'dock' | 'topbar'>('desktop');
    readonly title = input('');
    readonly iconName = input('applications-utilities');
    readonly parts = {actor: null as St.BoxLayout | null, header: null as St.BoxLayout | null, body: null as St.BoxLayout | null};
    readonly refs = {
        actor: (box: St.BoxLayout) => { this.parts.actor = box; },
        header: (box: St.BoxLayout) => { this.parts.header = box; },
        body: (box: St.BoxLayout) => { this.parts.body = box; },
    };

    cardClass(): string {
        return `${this.target() === 'desktop' ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock'} card ${this.widget()}-widget`;
    }

    regularIcon(): string {
        return regular(this.iconName());
    }
}
