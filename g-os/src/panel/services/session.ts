import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import AccountsService from 'gi://AccountsService';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import * as UserWidget from 'resource:///org/gnome/shell/ui/userWidget.js';
import { ResourceScope, connectGObjectSignal } from 'gnome-extension-framework/runtime';
import { activateApp, lookupApp, SETTINGS_APP } from '../../core/services/apps.ts';
import { SessionMenu } from '../models/session-menu.ts';
import { addMenuButton } from './buttons.ts';
import type { PanelBar } from './panel-bar.ts';

/** The session button at the right of the bar: user, lock, log out, restart, power off. */
export function createSession(bar: PanelBar): void {
  const button = addMenuButton(bar, { iconName: 'avatar-default-symbolic', accessibleName: 'Session', styleClass: 'g-os-session-button' },
    'g-os-menu-session');
  bar.sessionButton = button;
  const realName = GLib.get_real_name();
  const controller = new SessionMenu(button.menu, { St, Clutter, PopupMenu } as any, {
    actions: SystemActions.getDefault(),
    userName: realName && realName !== 'Unknown' ? realName : GLib.get_user_name(),
    avatar: createAvatar(bar.scope),
    openPreferences: () => bar.deps.extension.openPreferences(),
    openSettings: () => activateApp(SETTINGS_APP),
    canOpenSettings: () => Boolean(lookupApp(SETTINGS_APP)),
  } as any);
  bar.scope.add(() => controller.destroy());
  bar.panel.add_child(button.container);
}

/** Native avatar of the logged-in user, kept current while the account loads or changes. */
function createAvatar(scope: ResourceScope): unknown {
  try {
    const user = (AccountsService as any).UserManager.get_default().get_user(GLib.get_user_name());
    const avatar = new (UserWidget as any).Avatar(user, { iconSize: 32 });
    for (const name of ['notify::is-loaded', 'changed']) connectGObjectSignal(user, name, () => avatar.update(), scope);
    avatar.update();
    return avatar;
  } catch (error) {
    console.error('g-os: avatar de session', error);
    return undefined;
  }
}
