import {Component, input} from 'gnome-extension-framework/runtime';

/** The top of a menu: an icon on a disc, or a picture of its own, a title over what is going on, then a value. */
@Component({selector: 'g-os-menu-hero', templateUrl: './menu-hero.gtpl'})
export class MenuHero {
    readonly iconName = input('');
    /** Shown in place of the icon and its disc: an avatar, a gauge. */
    readonly picture = input<unknown>(null);
    /** What the menu is about is turned off: its disc loses its colour. */
    readonly off = input(false);
    readonly title = input('');
    /** Takes no room when it is empty, like `value`. */
    readonly detail = input('');
    readonly value = input('');
}
