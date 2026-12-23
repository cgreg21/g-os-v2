import type Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, computed, input, output, viewChild} from 'gnome-extension-framework/runtime';
import type {NamedWorkspace} from '../../common/models/workspace-names.ts';
import type {Rect} from '../models/tiles.ts';
import {autoText, layoutPicture, type WindowLayout} from '../models/window-layouts.ts';

/** A saved layout: a small drawing of its windows, its name, the key and the screens that open it, and the button that removes it. */
@Component({selector: 'g-os-layout-card', templateUrl: './layout-card.gtpl'})
export class LayoutCard {
    readonly layout = input.required<WindowLayout>();
    readonly named = input<readonly NamedWorkspace[]>([]);
    readonly number = input(1);
    readonly width = input(200);
    readonly selected = input(false);
    readonly removing = input(false);
    readonly iconOf = input.required<(app: string) => Gio.Icon>();
    readonly picked = output<void>();
    readonly removed = output<void>();
    readonly autoToggled = output<void>();
    readonly startupToggled = output<void>();
    readonly workspaceTurned = output<void>();
    readonly actor = viewChild.required<St.BoxLayout>('actor');
    /** Inside the padding and the border of the card. */
    readonly pictureWidth = computed(() => this.width() - 18);
    readonly pictureHeight = computed(() => Math.round(this.pictureWidth() * 0.58));
    readonly picture = computed(() => layoutPicture(this.layout(), this.pictureWidth(), this.pictureHeight()));
    readonly String = String;
    readonly autoText = autoText;

    iconSize({width, height}: Rect): number {
        return Math.max(8, Math.min(36, Math.round(Math.min(width, height) * 0.5)));
    }
}
