import {Component, input, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputValues} from 'gnome-extension-framework/runtime';

export interface NotificationEntry {
    readonly key: number;
    /** The Shell's own message widget of the notification, embedded as it is. */
    readonly actor: unknown;
}

/** The pending notifications, in the message view the Shell styles its messages in. */
@Component({selector: 'g-os-notification-list', templateUrl: './notification-list.gtpl'})
export class NotificationList {
    readonly owner = input.required<{readonly entries: ReadonlySignal<readonly NotificationEntry[]>}>();
}

/** Mounts the list; destroying its actor destroys the view. */
export function createNotificationList(owner: InputValues<NotificationList>['owner']) {
    const view = mountShellView(NotificationList, {owner});
    return view.view.node;
}
