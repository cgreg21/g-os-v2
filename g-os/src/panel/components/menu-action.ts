import type St from 'gi://St';
import {Component, input, type InputProps} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** A round button at the end of the top of a menu: the settings of what the menu shows, most of the time. */
@Component({selector: 'g-os-menu-action', templateUrl: './menu-action.gtpl'})
export class MenuAction {
    readonly iconName = input('');
    readonly label = input('');
    readonly activate = input<() => void>(() => {});
}

export function createMenuActionButton(inputs: InputProps<Pick<MenuAction, 'iconName' | 'label' | 'activate'>>): St.Button {
    return mountShellView(MenuAction, inputs as Record<string, unknown>).view.node as St.Button;
}
