import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {addMenuFooter, createMenuHeader, createMenuRow, createMenuSwitchRow, type MenuToolkit} from '../models/menu-layout.ts';
import {ResourceScope, signal} from 'gnome-extension-framework/runtime';
import {createTextButton} from 'gnome-extension-framework/ui';
import {createNotificationList, type NotificationEntry} from '../components/notification-list.ts';
import { disconnect } from 'gnome-extension-framework/runtime';

/**
 * Notifications menu of the topbar: a header with the clear button, the
 * do-not-disturb switch, the pending notifications, then the settings link.
 *
 * Each notification is shown by the message widget of GNOME Shell itself, so it
 * looks and behaves as in the Shell's own list under every theme.
 */

/** GSettings key of `org.gnome.desktop.notifications`; banners are off while not disturbing. */
const SHOW_BANNERS = 'show-banners';

export interface NotificationMenuOptions {
    getNotifications: () => any[];
    /** Builds the native message widget of a notification. */
    createMessage: (notification: any) => any;
    /** Settings object of `org.gnome.desktop.notifications`. */
    settings: any;
    openSettings: () => void;
}

export class NotificationMenu {
    private readonly cleanup = new ResourceScope();
    readonly clearButton: any;
    /** One message widget per pending notification. */
    readonly entries = signal<readonly NotificationEntry[]>([]);
    private nextKey = 0;
    private readonly doNotDisturb: any;
    private readonly listItem: any;
    private readonly emptyRow: any;
    private destroyed = false;

    private readonly toolkit = {St, Clutter, PopupMenu} as unknown as MenuToolkit;

    constructor(private readonly menu: any,
        private readonly options: NotificationMenuOptions) {
        const {settings, openSettings} = options;

        const header = createMenuHeader(this.toolkit,
            {iconName: 'preferences-system-notifications-symbolic', title: 'Notifications'});
        header.detail.visible = false;
        this.clearButton = createTextButton({label: 'Effacer', accessibleName: 'Effacer toutes les notifications',
            onClick: () => this.clear()});
        header.item.add_child(this.clearButton);
        menu.addMenuItem(header.item);

        this.doNotDisturb = createMenuSwitchRow(this.toolkit, {iconName: 'notifications-disabled-symbolic',
            label: 'Ne pas déranger', checked: !settings.get_boolean(SHOW_BANNERS)}).item;
        this.cleanup.add(disconnect(this.doNotDisturb, this.doNotDisturb.connect('toggled',
            (_item: unknown, enabled: boolean) => {
                if (!this.destroyed && settings.get_boolean(SHOW_BANNERS) === enabled)
                    settings.set_boolean(SHOW_BANNERS, !enabled);
            })));
        this.cleanup.add(disconnect(settings, settings.connect(`changed::${SHOW_BANNERS}`, () => {
            if (!this.destroyed)
                this.doNotDisturb.setToggleState(!settings.get_boolean(SHOW_BANNERS));
        })));
        menu.addMenuItem(this.doNotDisturb);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this.listItem = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
        this.listItem.remove_style_class_name?.('popup-inactive-menu-item');
        this.listItem.setOrnament?.(PopupMenu.Ornament?.HIDDEN);
        this.listItem.add_child(createNotificationList(this));
        menu.addMenuItem(this.listItem);
        this.emptyRow = createMenuRow(this.toolkit, {label: 'Aucune notification'});
        menu.addMenuItem(this.emptyRow);

        addMenuFooter(menu, this.toolkit, 'Paramètres des notifications', openSettings);
        this.refresh();
    }

    /** Rebuilds the list from the notifications pending right now. */
    refresh(): void {
        if (this.destroyed)
            return;
        const notifications = this.options.getNotifications();
        this.entries.set(notifications.map(notification =>
            ({key: this.nextKey++, actor: this.createEntry(notification)})));
        const pending = notifications.length > 0;
        this.listItem.visible = pending;
        this.emptyRow.visible = !pending;
        this.clearButton.visible = pending;
    }

    clear(): void {
        if (this.destroyed)
            return;
        for (const notification of this.options.getNotifications())
            notification.destroy();
        this.refresh();
    }

    private createEntry(notification: any): any {
        try {
            const message = this.options.createMessage(notification);
            // The message activates its notification itself; the menu only gets out of the way.
            message.connect('clicked', () => this.menu.close());
            return message;
        } catch (error) {
            // The message widget is internal to the Shell: stay usable if a release changes it.
            console.error('G-OS notification message:', error);
            return createMenuRow(this.toolkit, {
                label: notification.title || notification.source?.title || 'Notification',
                detail: notification.body || undefined,
                onActivate: () => {
                    notification.activate();
                    this.menu.close();
                },
            });
        }
    }

    destroy(): void {
        if (this.destroyed)
            return;
        this.destroyed = true;
        this.cleanup.dispose();
    }
}
