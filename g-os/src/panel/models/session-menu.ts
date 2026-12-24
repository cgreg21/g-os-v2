import {ResourceScope, signal} from 'gnome-extension-framework/runtime';
import type {MenuTile} from '../components/menu-tiles.ts';
import {createMenuHeader, createMenuTilesItem, type MenuToolkit} from './menu-layout.ts';

/** Session menu of the topbar: who is logged in, then the system actions, from the least to the most disruptive. */

interface SessionAction {
    key: string;
    label: string;
    accessibleName?: string;
    iconName: string;
    /** Property of the system actions telling whether the action is allowed. */
    capability: string;
    /** Method of the system actions performing it. */
    activate: string;
    danger?: boolean;
}

const SESSION_ACTIONS: readonly SessionAction[] = [
    {key: 'lock-screen', label: 'Verrouiller', accessibleName: 'Verrouiller la session', iconName: 'system-lock-screen-symbolic',
        capability: 'canLockScreen', activate: 'activateLockScreen'},
    {key: 'suspend', label: 'Veille', accessibleName: 'Suspendre', iconName: 'weather-clear-night-symbolic',
        capability: 'canSuspend', activate: 'activateSuspend'},
    {key: 'logout', label: 'Déconnexion', accessibleName: 'Se déconnecter', iconName: 'system-log-out-symbolic',
        capability: 'canLogout', activate: 'activateLogout'},
    {key: 'restart', label: 'Redémarrer', iconName: 'system-reboot-symbolic', capability: 'canRestart', activate: 'activateRestart', danger: true},
    {key: 'power-off', label: 'Éteindre', iconName: 'system-shutdown-symbolic', capability: 'canPowerOff', activate: 'activatePowerOff', danger: true},
];

export interface SessionMenuOptions {
    /** GNOME Shell system actions: `can…` properties, `activate…` methods and their notifications. */
    actions: any;
    userName: string;
    /** Under the name: the system in use. */
    system: string;
    /** Avatar actor of the user; a generic icon is shown without it. */
    avatar?: any;
}

export class SessionMenu {
    private readonly cleanup = new ResourceScope();
    private readonly tiles = signal<readonly MenuTile[]>([]);

    constructor(menu: any, toolkit: MenuToolkit, {actions, userName, system, avatar}: SessionMenuOptions) {
        menu.addMenuItem(createMenuHeader(toolkit,
            {picture: avatar, iconName: 'avatar-default-symbolic', title: userName, detail: system}).item);
        menu.addMenuItem(createMenuTilesItem(toolkit, this.tiles));
        // What the system does not allow right now is greyed out.
        const refresh = () => this.tiles.set(SESSION_ACTIONS.map(({capability, activate, ...tile}) => ({
            ...tile, sensitive: Boolean(actions[capability]),
            activate: () => {
                menu.close();
                if (actions[capability])
                    actions[activate]();
            },
        })));
        for (const {key} of SESSION_ACTIONS)
            this.cleanup.connect(actions, `notify::can-${key}`, refresh);
        this.cleanup.connect(menu, 'open-state-changed', (_menu: unknown, open: boolean) => {
            if (open)
                refresh();
        });
        refresh();
    }

    destroy(): void {
        this.cleanup.dispose();
    }
}
