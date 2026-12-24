import type St from 'gi://St';
import {Component, input, type InputProps} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The top of a menu: an icon on a disc, or a picture of its own, a title over what is going on, then a value. */
@Component({selector: 'g-os-menu-hero', templateUrl: './menu-hero.gtpl'})
export class MenuHero {
    readonly iconName = input('');
    /** Shown in place of the icon and its disc: an avatar, a gauge. */
    readonly picture = input<unknown>(null);
    readonly title = input('');
    readonly detail = input('');
    readonly value = input('');
}

/** Creates the top of a menu; returns its parts, to update in place. A text that is empty takes no room. */
export function createMenuHero(inputs: InputProps<Pick<MenuHero, 'iconName' | 'picture' | 'title' | 'detail' | 'value'>>) {
    const view = mountShellView(MenuHero, inputs as Record<string, unknown>);
    const parts = view.refs<{badge?: St.Bin; icon?: St.Icon; title: St.Label; detail: St.Label; value: St.Label}>();
    for (const label of [parts.detail, parts.value]) {
        const sync = () => { label.visible = label.text !== ''; };
        label.connect('notify::text', sync);
        sync();
    }
    return {...parts, node: view.view.node};
}
