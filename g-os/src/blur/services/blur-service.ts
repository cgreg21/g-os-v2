import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import type {Service} from '../../app/service.js';
import type {GameModeService} from '../../core/services/game-mode-service.js';
import type {SettingsService} from '../../core/services/settings-service.js';
import type {DesktopWidgetsService} from '../../widget-system/services/desktop-widgets-service.js';
import {MenuBlurService} from './menu-blur.js';
import {NotificationBlurService} from './notification-blur.js';
import {NativeWindowBlur} from 'gnome-extension-framework/ui';
import {pauseBackdrops, setBackdropQuality} from '../../core/services/backdrop-registry.js';
import type {BackdropService} from '../../wallpaper/services/backdrop-service.js';
import {GlassStyle} from './glass-style.js';
import {LightEffects} from './light-effects.js';
import {BackdropDamage} from './backdrop-damage.js';
import {syncWidgetBlur} from './widget-blur.js';
import {OverviewBlur} from './overview-blur.js';
import {AppFolderBlur} from './app-folder-blur.js';
import {DialogBlur} from './dialog-blur.js';
import {WindowBlurService} from './window-blur.js';

/**
 * Every blur of g-os: notifications, menus (and Dock stack labels), desktop widgets, windows of the applications,
 * wallpaper of the overview, folders of the applications, screen behind the dialogs, and the strength of the blur that GNOME itself puts behind the windows that ask for it. Each part follows its own `*-blur*` keys.
 */
export class BlurService implements Service {
    private scope = new ResourceScope();
    private parts: {notifications: NotificationBlurService; menus: MenuBlurService; windows: WindowBlurService; overview: OverviewBlur; folders: AppFolderBlur; dialogs: DialogBlur; native: NativeWindowBlur; damage: BackdropDamage} | undefined;
    private light: LightEffects | undefined;
    private glass: GlassStyle | undefined;

    constructor(
        private readonly settings: SettingsService,
        private readonly widgets: DesktopWidgetsService,
        private readonly games: GameModeService,
        private readonly backdrop: BackdropService,
    ) {}

    start(): void {
        const settings = this.settings.settings;
        const parts = {
            notifications: new NotificationBlurService(Main.messageTray, settings),
            menus: new MenuBlurService(Main.uiGroup, settings),
            windows: new WindowBlurService(this.settings),
            overview: new OverviewBlur(this.settings),
            folders: new AppFolderBlur(this.settings),
            dialogs: new DialogBlur(this.settings),
            native: new NativeWindowBlur(global.compositor, settings),
            damage: new BackdropDamage(global.window_group),
        };
        this.parts = parts;
        const light = this.light = new LightEffects(this.settings, this.games, saving => this.lighten(saving));
        const scope = this.scope;
        this.settings.watch(['notification-blur', 'notification-blur-radius'], () => parts.notifications.sync(), scope);
        this.settings.watch(['menu-blur', 'menu-blur-radius'], () => parts.menus.sync(), scope);
        this.settings.watch(['app-blur', 'app-blur-radius', 'app-blur-opacity', 'app-blur-corners', 'app-blur-ignored', 'app-blur-liquid', 'app-blur-liquid-opacity', 'glass-liquid'], () => parts.windows.sync(), scope);
        this.settings.watch(['overview-blur', 'overview-blur-radius', 'overview-blur-brightness'], () => parts.overview.sync(), scope);
        this.settings.watch(['app-folder-blur', 'app-folder-blur-radius'], () => parts.folders.sync(), scope);
        this.settings.watch(['dialog-blur', 'dialog-blur-radius'], () => parts.dialogs.sync(), scope);
        this.settings.watch(['blur-quality'], () => setBackdropQuality(this.settings.int('blur-quality')), scope);
        setBackdropQuality(this.settings.int('blur-quality'));
        this.glass = new GlassStyle(this.settings, this.backdrop);
        this.settings.watch(['light-effects'], () => light.sync(), scope);
        this.settings.watch(['window-native-blur-customize', 'window-native-blur-radius'], () => parts.native.sync(), scope);
        this.settings.watch(['desktop-widget-blur', 'desktop-widget-blur-radius'], () => this.syncWidgets(), scope);
        this.widgets.onActorsChanged(() => this.syncWidgets(), scope);
        scope.connect(Main.sessionMode, 'updated', () => {
            parts.notifications.sync();
            parts.menus.sync();
        });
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
        parts?.windows.destroy();
        parts?.overview.destroy();
        parts?.folders.destroy();
        parts?.dialogs.destroy();
        parts?.native.destroy();
        parts?.damage.destroy();
        this.glass?.destroy();
        this.light?.destroy();
        pauseBackdrops(false);
    }

    /** Puts every blur aside, or brings them back. The windows of the applications are opaque without theirs. */
    private lighten(saving: boolean): void {
        pauseBackdrops(saving);
        this.parts?.windows.sync();
        this.parts?.overview.sync();
        this.parts?.folders.sync();
    }

    private syncWidgets(): void {
        const enabled = this.settings.bool('desktop-widget-blur');
        const radius = this.settings.int('desktop-widget-blur-radius');
        for (const actor of this.widgets.actors())
            syncWidgetBlur(actor, enabled, radius);
    }
}
