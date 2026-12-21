import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Component, input} from 'gnome-extension-framework/runtime';
import {ownPopupMenu} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

/**
 * Icon of an St.Icon that is hidden when the button has no icon. GJS cannot bind `null` to a GIcon property
 * ("Could not guess unspecified GValue type"), so the hidden icon keeps this placeholder instead.
 */
const HIDDEN_ICON = 'image-missing';

/**
 * The shared button of the top bar: an St.Button with an optional icon and an optional label. The returned
 * actor keeps `panelContent`, `panelIcon` and `panelLabel` (null when absent) for the metrics and the callers
 * that update the icon or the text afterwards.
 */
@Component({selector: 'g-os-panel-button', templateUrl: './panel-button.gtpl'})
export class PanelButton {
    readonly iconName = input<string | null>(null);
    readonly gicon = input<Gio.Icon | null>(null);
    readonly fallbackGicon = input<Gio.Icon | null>(null);
    /** `null` means no label; `''` an empty label filled later through `panelLabel`. */
    readonly text = input<string | null>(null);
    readonly labelName = input('');
    readonly labelClass = input('');
    readonly labelVisible = input(true);
    readonly accessibleName = input('');
    readonly styleClass = input('');
    readonly visible = input(true);
    readonly canFocus = input(true);
    readonly reactive = input(true);
    content: St.BoxLayout | null = null;
    iconActor: St.Icon | null = null;
    labelActor: St.Label | null = null;

    readonly refs = {
        content: (content: St.BoxLayout) => {
            this.content = content;
        },
        icon: (icon: St.Icon) => {
            this.iconActor = icon;
        },
        label: (label: St.Label) => {
            // The label fills the button height (translation_y is an optical baseline correction) and centres its text.
            label.clutter_text.y_align = Clutter.ActorAlign.CENTER;
            this.labelActor = label;
        },
    };

    buttonClass(): string {
        return ['panel-button', 'g-os-panel-button', this.styleClass()].filter(Boolean).join(' ');
    }

    hasIcon(): boolean {
        return Boolean(this.iconName() || this.gicon());
    }

    hasLabel(): boolean {
        return this.text() !== null && this.text() !== undefined;
    }

    icon(): Gio.Icon {
        const iconName = this.iconName();
        return this.gicon() ?? gioIcon(iconName || HIDDEN_ICON);
    }

    fallbackIcon(): Gio.Icon {
        return this.fallbackGicon() ?? gioIcon(HIDDEN_ICON);
    }
}

export type PanelButtonOptions = InputProps<Pick<PanelButton, 'iconName' | 'gicon' | 'fallbackGicon' | 'text' | 'labelName' |
    'labelClass' | 'labelVisible' | 'accessibleName' | 'styleClass' | 'visible' | 'canFocus' | 'reactive'>>;

/** Creates a top-bar button (destroying the actor destroys the component). */
export function createPanelButton(options: PanelButtonOptions = {}): any {
    const view = mountShellView(PanelButton, options as Record<string, unknown>);
    const button = view.view.node as any;
    const instance = view.instance as PanelButton;
    // Several children sit in a GEF fragment box inside the content box: the spacing belongs to that box.
    button.panelContent = instance.iconActor?.get_parent() ?? instance.content;
    button.panelIcon = instance.hasIcon() ? instance.iconActor : null;
    button.panelLabel = instance.hasLabel() ? instance.labelActor : null;
    return button;
}

/**
 * The same button with its own popup menu (an St.Button, not a PanelMenu.Button). `createMenu` lets a button
 * show a ready-made Shell menu instead of an empty one to fill.
 */
export function createPanelMenuButton(uiGroup: Clutter.Actor,
    {createMenu = null, ...options}: PanelButtonOptions & {createMenu?: ((source: Clutter.Actor) => any) | null} = {}): any {
    const button = createPanelButton(options);
    button.container = button;
    button.menu = createMenu?.(button) ?? new PopupMenu.PopupMenu(button, 0.5, St.Side.TOP);
    ownPopupMenu({source: button, menu: button.menu, uiGroup, closeOnDestroy: true});
    button.connect('clicked', () => button.menu.toggle());
    button.connect('popup-menu', () => button.menu.open());
    return button;
}
