import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ResourceScope, connectGObjectSignal} from 'gnome-extension-framework/runtime';
import type {Service} from '../../app/service.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {DesktopWidgetsService} from '../../widget-system/services/desktop-widgets-service.ts';
import {MenuBlurService} from './menu-blur.ts';
import {NotificationBlurService} from './notification-blur.ts';
import {NativeWindowBlur} from 'gnome-extension-framework/ui';
import {WindowBlurService} from './window-blur.ts';
import {syncWidgetBlur} from './widget-blur.ts';

/**
 * Every blur of g-os: notifications, menus (and Dock stack labels), windows (Mutter's own blur or the
 * experimental one) and desktop widgets. Each part follows its own `*-blur*` keys.
 */
export class BlurService implements Service {
    private scope = new ResourceScope();
    private parts: {notifications: NotificationBlurService; menus: MenuBlurService; native: NativeWindowBlur; windows: WindowBlurService} | undefined;

    constructor(
        private readonly settings: SettingsService,
        private readonly widgets: DesktopWidgetsService,
    ) {}

    start(): void {
        const settings = this.settings.settings;
        const parts = {
            notifications: new NotificationBlurService(Main.messageTray, settings),
            menus: new MenuBlurService(Main.uiGroup, settings),
            native: new NativeWindowBlur(global.compositor, settings),
            windows: new WindowBlurService(settings),
        };
        this.parts = parts;
        const scope = this.scope;
        this.settings.watch(['notification-blur', 'notification-blur-radius'], () => parts.notifications.sync(), scope);
        this.settings.watch(['menu-blur', 'menu-blur-radius'], () => parts.menus.sync(), scope);
        this.settings.watch(['window-native-blur-customize', 'window-native-blur-radius'], () => parts.native.sync(), scope);
        this.settings.watch(['window-blur', 'window-blur-radius'], () => parts.windows.sync(), scope);
        this.settings.watch(['desktop-widget-blur', 'desktop-widget-blur-radius'], () => this.syncWidgets(), scope);
        this.widgets.onActorsChanged(() => this.syncWidgets(), scope);
        connectGObjectSignal(Main.sessionMode, 'updated', () => {
            parts.notifications.sync();
            parts.menus.sync();
            parts.windows.sync();
        }, scope);
        this.syncWidgets();
    }

    stop(): void {
        this.scope.dispose();
        this.scope = new ResourceScope();
        for (const actor of this.widgets.actors())
            syncWidgetBlur(actor, false, 0);
        const parts = this.parts;
        this.parts = undefined;
        parts?.notifications.destroy();
        parts?.menus.destroy();
        parts?.native.destroy();
        parts?.windows.destroy();
    }

    private syncWidgets(): void {
        const enabled = this.settings.bool('desktop-widget-blur');
        const radius = this.settings.int('desktop-widget-blur-radius');
        for (const actor of this.widgets.actors())
            syncWidgetBlur(actor, enabled, radius);
    }
}
