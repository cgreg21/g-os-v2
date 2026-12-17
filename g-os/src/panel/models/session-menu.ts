import {createMenuHeader, type MenuToolkit} from './menu-layout.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

/**
 * Session menu of the topbar: who is logged in, then the system actions grouped
 * from the least to the most disruptive, then the settings links.
 *
 * It is built from native popup-menu items only and imports nothing from GNOME,
 * so it can be tested with doubles.
 */

interface SessionAction {
    label: string;
    iconName: string;
    /** Property of the system actions telling whether the action is allowed. */
    capability: string;
    /** Method of the system actions performing it. */
    activate: string;
    signal: string;
}

const SESSION_ACTIONS: readonly (readonly SessionAction[])[] = [
    [
        {label: 'Verrouiller la session', iconName: 'system-lock-screen-symbolic',
            capability: 'canLockScreen', activate: 'activateLockScreen', signal: 'notify::can-lock-screen'},
        {label: 'Suspendre', iconName: 'media-playback-pause-symbolic',
            capability: 'canSuspend', activate: 'activateSuspend', signal: 'notify::can-suspend'},
    ],
    [
        {label: 'Se déconnecter', iconName: 'system-log-out-symbolic',
            capability: 'canLogout', activate: 'activateLogout', signal: 'notify::can-logout'},
    ],
    [
        {label: 'Redémarrer', iconName: 'system-reboot-symbolic',
            capability: 'canRestart', activate: 'activateRestart', signal: 'notify::can-restart'},
        {label: 'Éteindre', iconName: 'system-shutdown-symbolic',
            capability: 'canPowerOff', activate: 'activatePowerOff', signal: 'notify::can-power-off'},
    ],
];

export interface SessionMenuOptions {
    /** GNOME Shell system actions: `can…` properties, `activate…` methods and their notifications. */
    actions: any;
    userName: string;
    /** Avatar actor of the user; a generic icon is shown without it. */
    avatar?: any;
    openPreferences: () => void;
    openSettings: () => void;
    canOpenSettings: () => boolean;
}

export class SessionMenu {
    private readonly cleanup = new ResourceScope();
    private readonly items: {item: any; capability: string}[] = [];
    private readonly settingsItem: any;
    private destroyed = false;

    constructor(menu: any, toolkit: MenuToolkit, private readonly options: SessionMenuOptions) {
        const {actions, userName, avatar, openPreferences, openSettings} = options;
        menu.addMenuItem(createMenuHeader(toolkit,
            {icon: avatar, iconName: 'avatar-default-symbolic', title: userName}).item);
        for (const group of SESSION_ACTIONS) {
            menu.addMenuItem(new toolkit.PopupMenu.PopupSeparatorMenuItem());
            for (const {label, iconName, capability, activate, signal} of group) {
                const item = menu.addAction(label, () => {
                    if (!this.destroyed && actions[capability])
                        actions[activate]();
                }, iconName);
                this.items.push({item, capability});
                this.cleanup.add(disconnect(actions, actions.connect(signal, () => this.refresh())));
            }
        }
        menu.addMenuItem(new toolkit.PopupMenu.PopupSeparatorMenuItem());
        menu.addAction('Préférences G-Os', () => openPreferences());
        this.settingsItem = menu.addAction('Paramètres système', () => openSettings());
        this.cleanup.add(disconnect(menu, menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
            if (open)
                this.refresh();
        })));
        this.refresh();
    }

    /** Greys out what the system does not allow right now. */
    refresh(): void {
        if (this.destroyed)
            return;
        for (const {item, capability} of this.items)
            item.setSensitive(Boolean(this.options.actions[capability]));
        this.settingsItem.setSensitive(this.options.canOpenSettings());
    }

    destroy(): void {
        if (this.destroyed)
            return;
        this.destroyed = true;
        this.cleanup.dispose();
    }
}
