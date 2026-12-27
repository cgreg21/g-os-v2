import Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';
import type {DesktopItem} from '../services/items.ts';
import type {IconButton} from '../services/selection.ts';
import type {InputProps} from 'gnome-extension-framework/runtime';

/** Label positions of the `desktop-icons-label-position` setting. */
const LABEL_LEFT = 0;
const LABEL_BELOW = 2;
/** The shadow under the names of the icons: keeps them readable over a bright wallpaper. */
const LABEL_SHADOW = '0 1px 3px rgba(0, 0, 0, 0.75)';

/** One icon of the desktop: its picture and its name, to the left, right or below. */
@Component({selector: 'g-os-desktop-icon', templateUrl: './desktop-icon.gtpl'})
export class DesktopIcon {
    readonly item = input.required<DesktopItem>();
    readonly iconSize = input(48);
    readonly labelPosition = input(LABEL_BELOW);
    readonly width = input(96);
    readonly cell = input(96);
    /** `desktop-icons-shadow`: a shadow under the picture. */
    readonly iconShadow = input(true);
    /** `desktop-icons-label-shadow`: a shadow under the name. */
    readonly labelShadow = input(true);
    /** Called when the label's style changes: the icons are placed again from their new heights. */
    readonly onRelayout = input<() => void>(() => {});

    /** The colour of the name over the background of a selected icon; empty when it is straight on the wallpaper. */
    readonly nameColor = signal('');

    horizontal(): boolean {
        return this.labelPosition() !== LABEL_BELOW;
    }

    icon(): Gio.Icon {
        const item = this.item();
        return item.iconName ? gioIcon(item.iconName) : item.icon ?? gioIcon('text-x-generic');
    }

    iconClass(): string {
        return this.iconShadow() ? 'g-os-icon-shadow' : '';
    }

    labelWidth(): number {
        return this.horizontal() ? Math.max(24, this.width() - this.iconSize() - 12) : this.cell() - 8;
    }

    labelStyle(): string {
        const align = this.labelPosition() === LABEL_LEFT ? 'right' : this.horizontal() ? 'left' : 'center';
        const color = this.nameColor.get();
        return `text-align: ${align}; text-shadow: ${this.labelShadow() && !color ? LABEL_SHADOW : 'none'};${color ? ` color: ${color};` : ''}`;
    }
}

/** Creates the button of a desktop icon (destroying it destroys the component). */
export function createDesktopIcon(inputs: InputProps<Pick<DesktopIcon, 'item' | 'iconSize' | 'labelPosition' | 'width' | 'cell' |
    'iconShadow' | 'labelShadow' | 'onRelayout'>>): IconButton {
    const view = mountShellView(DesktopIcon, inputs as Record<string, unknown>);
    const button = view.view.node as IconButton;
    button.nameColor = view.instance.nameColor;
    button.nameLabel = view.refs<{label: St.Label}>().label;
    return button;
}
