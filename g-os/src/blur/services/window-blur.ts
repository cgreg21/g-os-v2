import Meta from 'gi://Meta';
import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {isFirefoxPipWindow} from '../../core/models/pip-window.ts';
import {backdropsPaused} from '../../core/services/backdrop-registry.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import {appOf} from '../../core/services/window-app.ts';
import {blurredWindows} from '../models/window-blur.ts';
import {WindowBackdrop} from './window-backdrop.ts';

const {NORMAL, DIALOG, MODAL_DIALOG, UTILITY} = Meta.WindowType;
/** What changes the windows to blur, or where their blur is. */
const CHANGES = ['size-changed', 'position-changed', 'workspace-changed', 'notify::minimized', 'notify::fullscreen'];

/** The windows of applications, without their menus. The drop-down terminal is out of the lists: it has its own look. */
const isAppWindow = (window: Meta.Window): boolean => [NORMAL, DIALOG, MODAL_DIALOG, UTILITY].includes(window.window_type)
    && (!window.skip_taskbar || window.get_transient_for() !== null);

/**
 * Blurs what is behind the windows of the applications (`app-blur*`), which do not ask for it: their content is
 * made translucent, or its plain surfaces only with a liquid glass. A full screen window, and those of the ignored applications, stay as they are.
 */
export class WindowBlurService {
    private active: ResourceScope | null = null;
    private readonly followed = new Map<Meta.Window, ResourceScope>();
    private readonly backdrops = new Map<Meta.WindowActor, WindowBackdrop>();

    private readonly style = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});

    constructor(private readonly settings: SettingsService) {}

    sync(): void {
        if (!this.settings.bool('app-blur') || backdropsPaused()) {
            this.destroy();
            return;
        }
        if (!this.active) {
            const scope = this.active = new ResourceScope();
            scope.connect(global.display, 'window-created', (_display: unknown, window: unknown) => this.follow(window as Meta.Window));
            scope.connect(global.display, 'restacked', () => this.refresh());
            scope.connect(Shell.WindowTracker.get_default(), 'tracked-windows-changed', () => this.refresh());
            scope.connect(this.style, 'changed::color-scheme', () => this.refresh());
            for (const actor of global.get_window_actors()) {
                if (actor.meta_window)
                    this.follow(actor.meta_window);
            }
        }
        this.refresh();
    }

    destroy(): void {
        this.active?.dispose();
        this.active = null;
        for (const scope of this.followed.values())
            scope.dispose();
        this.followed.clear();
        for (const backdrop of this.backdrops.values())
            backdrop.destroy();
        this.backdrops.clear();
    }

    private follow(window: Meta.Window): void {
        const scope = new ResourceScope();
        this.followed.set(window, scope);
        for (const signal of CHANGES)
            scope.connect(window, signal, () => this.refresh());
        scope.connect(window, 'unmanaging', () => {
            scope.dispose();
            this.followed.delete(window);
        });
    }

    private refresh(): void {
        const ignored = this.settings.strv('app-blur-ignored');
        // The actor of a closed window stays for its animation, as it is.
        const actors = global.get_window_actors().filter(actor => !actor.is_destroyed() && actor.meta_window && isAppWindow(actor.meta_window));
        const blurred = blurredWindows(actors.map(({meta_window: window}) => ({
            frame: window!.get_frame_rect(),
            workspace: window!.is_on_all_workspaces() ? null : window!.get_workspace()?.index() ?? null,
            minimized: window!.minimized,
            wanted: !window!.fullscreen && !ignored.includes(appOf(window!) ?? '') && !isFirefoxPipWindow(window!.get_wm_class(), window!.get_title()),
        })));
        const wanted = new Set(actors.filter((_actor, index) => blurred[index]));
        for (const [actor, backdrop] of this.backdrops) {
            if (!wanted.has(actor) && !actor.is_destroyed()) {
                backdrop.destroy();
                this.backdrops.delete(actor);
            }
        }
        const look = {
            radius: this.settings.int('app-blur-radius'),
            opacity: Math.round(this.settings.int('app-blur-opacity') * 2.55),
            corners: this.settings.int('app-blur-corners'),
            glass: this.settings.bool('glass-liquid') && this.settings.bool('app-blur-liquid')
                ? {opacity: this.settings.int('app-blur-liquid-opacity') / 100, light: this.style.get_string('color-scheme') !== 'prefer-dark'} : null,
        };
        for (const [level, actor] of actors.entries()) {
            if (wanted.has(actor))
                this.backdropOf(actor)?.update({...look, level});
        }
    }

    /** The blur of a window; null while the application has not drawn anything yet. */
    private backdropOf(actor: Meta.WindowActor): WindowBackdrop | null {
        const existing = this.backdrops.get(actor);
        const content = existing ? null : actor.get_first_child();
        if (!content)
            return existing ?? null;
        const backdrop = new WindowBackdrop(actor, actor.meta_window!, content, () => this.backdrops.delete(actor));
        this.backdrops.set(actor, backdrop);
        return backdrop;
    }
}
