import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageList from 'resource:///org/gnome/shell/ui/messageList.js';
import { openSettingsPanel } from '../../core/services/apps.ts';
import { NotificationMenu } from './notification-menu.ts';
import { addMenuButton } from './buttons.ts';
import type { PanelBar } from './panel-bar.ts';
import { createScrollBox } from 'gnome-extension-framework/ui';
import Clutter from 'gi://Clutter';
import { rehearseMenu } from '../../common/services/menu-rehearsal.ts';
import { alignMenuRows } from '../models/menu-rows.ts';

const pending = () => Main.messageTray.getSources().flatMap((source: any) => source.notifications ?? []);

/** The notifications button, shown while notifications are waiting, with their list in a scrollable menu. */
export function createNotifications(bar: PanelBar): void {
  const button = addMenuButton(bar, { iconName: 'preferences-system-notifications-symbolic', accessibleName: 'Notifications' },
    'g-os-menu-notifications');
  const menu = button.menu;
  bar.notificationButton = button;
  const scroll = menu._boxPointer?.bin ? createScrollBox(menu.box) : null;
  if (scroll) {
    menu._boxPointer.bin.set_child(null);
    menu._boxPointer.bin.set_child(scroll);
  }
  const controller = new NotificationMenu(menu, {
    getNotifications: pending,
    // The Shell's own message widget: every theme already styles it.
    createMessage: (notification: any) => new (MessageList as any).NotificationMessage(notification),
    settings: new Gio.Settings({ schema_id: 'org.gnome.desktop.notifications' }),
    openSettings: () => openSettingsPanel('notifications'),
  } as any);
  bar.notificationController = controller;
  bar.scope.add(() => controller.destroy());
  menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
    if (open) controller.refresh();
  });
  // The view only takes its content once it is shown: too late for its styles to be ready.
  rehearseMenu(menu, (ready) => {
    if (scroll && !scroll.get_child()) scroll.set_child(menu.box);
    if (!menu.isOpen) controller.refresh();
    alignMenuRows(menu.box, Clutter);
    ready();
    return () => undefined;
  });
  bar.panel.add_child(button.container);
  updateNotifications(bar);
}

export function updateNotifications(bar: PanelBar): void {
  const button = bar.notificationButton;
  if (!button) return;
  button.container.visible = bar.deps.settings.bool('panel-show-notifications') && pending().length > 0;
  if (!button.container.visible) button.menu.close();
  else if (button.menu.isOpen) bar.notificationController.refresh();
}
