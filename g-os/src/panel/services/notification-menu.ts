import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {createMenuHeader, createMenuItem, createMenuRow, createMenuTilesItem, type MenuToolkit} from '../models/menu-layout.ts';
import {ResourceScope, signal} from 'gnome-extension-framework/runtime';
import type {MenuTile} from '../components/menu-tiles.ts';
import {createNotificationList, type NotificationEntry} from '../components/notification-list.ts';

/**
 * Notifications menu of the topbar: how many are waiting, a tile that stops the
 * bubbles and one that clears them all, then the notifications.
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
    /** One message widget per pending notification. */
    readonly entries = signal<readonly NotificationEntry[]>([]);
    private nextKey = 0;
    private readonly tiles = signal<readonly MenuTile[]>([]);
    private readonly count: any;
    private readonly listItem: any;
    private destroyed = false;

    private readonly toolkit = {St, Clutter, PopupMenu} as unknown as MenuToolkit;

    constructor(private readonly menu: any,
        private readonly options: NotificationMenuOptions) {
        const {settings, openSettings} = options;

        const header = createMenuHeader(this.toolkit, {iconName: 'preferences-system-notifications-symbolic', title: 'Notifications',
            action: {label: 'Paramètres des notifications', activate: openSettings}});
        this.count = header.detail;
        menu.addMenuItem(header.item);
        menu.addMenuItem(createMenuTilesItem(this.toolkit, this.tiles, 2));
        this.cleanup.connect(settings, `changed::${SHOW_BANNERS}`, () => this.syncTiles());

        this.listItem = createMenuItem(this.toolkit);
        this.listItem.add_child(createNotificationList(this));
        menu.addMenuItem(this.listItem);
        this.refresh();
    }

    /** Rebuilds the list from the notifications pending right now. */
    refresh(): void {
        if (this.destroyed)
            return;
        const notifications = this.options.getNotifications();
        this.entries.set(notifications.map(notification =>
            ({key: this.nextKey++, actor: this.createEntry(notification)})));
        this.listItem.visible = notifications.length > 0;
        this.count.text = notifications.length > 1 ? `${notifications.length} en attente` : notifications.length === 1 ? '1 en attente'
            : 'Aucune notification';
        this.syncTiles();
    }

    private syncTiles(): void {
        if (this.destroyed)
            return;
        const {settings} = this.options;
        const banners = settings.get_boolean(SHOW_BANNERS);
        this.tiles.set([
            {key: 'dnd', label: 'Ne pas déranger', iconName: 'notifications-disabled-symbolic', active: !banners,
                activate: () => settings.set_boolean(SHOW_BANNERS, !banners)},
            {key: 'clear', label: 'Tout effacer', iconName: 'edit-clear-all-symbolic', sensitive: this.entries.get().length > 0,
                activate: () => this.clear()},
        ]);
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
