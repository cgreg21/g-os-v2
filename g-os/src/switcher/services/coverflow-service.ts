import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as AltTab from 'resource:///org/gnome/shell/ui/altTab.js';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import type {Service} from '../../app/service.ts';
import type {SettingsService} from '../../core/services/settings-service.ts';
import type {DockService} from '../../dock/services/dock-service.ts';
import {CoverflowController, createCoverflowSwitcher} from '../models/coverflow.ts';
import {createCoverflowCard, createCoverflowScene} from '../components/coverflow-card.ts';
import {roundedBackdropClass} from 'gnome-extension-framework/ui';

/** The blur behind the Cover Flow: the backdrop shows the desktop softened under the translucent scene. */
const createCoverflowBlur = () => {
    const effect = new (roundedBackdropClass())();
    effect.blurRadius = 30;
    return effect;
};

/** Cover Flow: replaces the Alt+Tab window switcher while `coverflow-enabled` is on. */
export class CoverflowService implements Service {
    private scope = new ResourceScope();
    private controller: CoverflowController | null = null;

    constructor(
        private readonly settings: SettingsService,
        private readonly dock: DockService,
    ) {}

    start(): void {
        this.settings.watch(['coverflow-*'], () => this.update(), this.scope);
        this.update();
    }

    stop(): void {
        this.scope.dispose();
        this.scope = new ResourceScope();
        this.controller?.destroy();
        this.controller = null;
    }

    private update(): void {
        if (!this.controller && !this.settings.bool('coverflow-enabled'))
            return;
        if (!this.controller) {
            const Popup = createCoverflowSwitcher({GObject, AltTab, St, Clutter, Meta, Main, global, createCard: createCoverflowCard, createScene: createCoverflowScene, createBlur: createCoverflowBlur});
            this.controller = new CoverflowController({
                wm: Main.wm, settings: this.settings.settings,
                createPopup: (settings: unknown) => {
                    this.dock.closeWindowPreviews();
                    return new Popup(settings);
                },
                modes: Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            });
        }
        this.controller.update();
    }
}
