import {conceal} from '../../common/services/motion.ts';
import GLib from 'gi://GLib';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ResourceScope, ChromeActorManager, LifecycleScope, disconnect} from 'gnome-extension-framework/runtime';
import {screenId} from '../../core/services/screens-service.ts';
import {createDockTooltip} from '../components/dock-tooltip.ts';
import {createDockBox, createDockContainer, createDockStrip, createDockViewport} from '../components/dock-frame.ts';

/** One Dock per monitor: its actors, created from the settings and destroyed before every full rebuild. */
export function withDockScreens(Base) {
    return class extends Base {
        _createDockScreens() {
            if (!this._settings.get_boolean('show-dock'))
                return;
            for (const monitor of Main.layoutManager.monitors)
                this._screens.push(this._createDockScreen(monitor));
        }

        _createDockScreen(monitor) {
            const position = this._settings.get_int('dock-position');
            let topChromeActor = null;
            const chrome = new ChromeActorManager<St.Widget>(
                (actor, options) => actor === topChromeActor
                    ? Main.layoutManager.addTopChrome(actor, options)
                    : Main.layoutManager.addChrome(actor, options),
                actor => {
                    // Mutter keeps the pending layout of an actor hidden in the same frame, and would then lay out
                    // a Dock that is not on the stage any more. Reading the allocation runs that layout now.
                    actor.get_allocation_box();
                    Main.layoutManager.removeChrome(actor);
                });
            const screen: any = {monitor, position, dockDocked: false, dockViewport: null,
                // The side of a popup's arrow: the bottom dock's popups open above it, so their arrow is on the bottom.
                popupSide: [St.Side.BOTTOM, St.Side.LEFT, St.Side.RIGHT][position],
                hoverAnimationUpdates: new Set(),
                lifecycle: new LifecycleScope(undefined, chrome),
                dockAdjustmentCleanup: new ResourceScope(),
                interactionDnd: this._layout.dnd(screenId(monitor)),
                appButtons: [], shortcutMenus: [], folderButtons: []};
            screen.lifecycle.add(() => screen.dockAdjustmentCleanup.dispose());
            screen.tooltip = createDockTooltip();
            topChromeActor = screen.tooltip;
            chrome.add(screen.tooltip);
            const padding = (key: string) => this._settings.get_int(key);
            screen.dock = createDockBox({vertical: position !== 0, style:
                `padding-top: ${padding('dock-padding-top')}px; padding-bottom: ${padding('dock-padding-bottom')}px; ` +
                `padding-left: ${padding('dock-padding-horizontal')}px; padding-right: ${padding('dock-padding-horizontal')}px; ` +
                `spacing: ${padding('dock-item-spacing')}px;`});
            let content = screen.dock;
            if (this._settings.get_int('dock-hover-animation') === 4) {
                screen.dockViewport = createDockViewport(screen.dock);
                content = screen.dockViewport;
            }
            // Attach the scroll view to the stage before parenting its content: St.ScrollView may allocate its
            // child while set_child() runs, before addChrome() can stage the actor.
            screen.dockContainer = createDockContainer(position !== 0);
            chrome.add(screen.dockContainer, {trackFullscreen: true});
            screen.dockContainer.set_child(content);
            screen.lifecycle.add(disconnect(screen.dockContainer, screen.dockContainer.connect('notify::hover', () => {
                for (const update of screen.hoverAnimationUpdates)
                    update();
            })));
            // At startup GNOME Shell lays out the chrome after the first rebuild and can leave the Dock at its
            // origin (top left) with the position set before that. Position it again once it has its allocation.
            screen.lifecycle.add(disconnect(screen.dockContainer, screen.dockContainer.connect('notify::allocation', () => {
                if (screen.dockPositionSource || screen.disposed)
                    return;
                const [width, height] = screen.dockContainer.get_size();
                if (width <= 0 || height <= 0)
                    return;
                screen.dockPositionSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                    screen.dockPositionSource = 0;
                    if (!screen.disposed)
                        this._positionDock(false, screen);
                    return GLib.SOURCE_REMOVE;
                });
            })));
            screen.lifecycle.add(() => {
                if (screen.dockPositionSource)
                    GLib.source_remove(screen.dockPositionSource);
                screen.dockPositionSource = 0;
            });
            this._configureDockBackground(screen);
            this._watchDockScroll(screen);
            if (this._settings.get_boolean('reserve-dock-space'))
                screen.dockReservation = createDockStrip({reactive: false});
            if (this._settings.get_boolean('dock-autohide') || this._settings.get_boolean('dock-hide-when-covered'))
                this._createDockEdge(screen);
            Main.ctrlAltTabManager.addGroup(screen.dockContainer, `Dock - écran ${monitor.index + 1}`, 'shell-focus-dash-symbolic', {
                proxy: screen.edge ?? screen.dockContainer,
                focusCallback: () => {
                    if (screen.monitor.inFullscreen)
                        return;
                    this._revealDock(screen);
                    screen.dockContainer.navigate_focus(null, St.DirectionType.TAB_FORWARD, false);
                },
            });
            screen.dockKeyController = new Clutter.KeyController();
            screen.lifecycle.add(disconnect(screen.dockKeyController, screen.dockKeyController.connect('key-press', () => {
                const [, key] = screen.dockKeyController.get_key();
                if (key !== Clutter.KEY_Escape)
                    return Clutter.EVENT_PROPAGATE;
                conceal(screen.tooltip);
                global.display.focus_default_window(global.get_current_time());
                this._queueDockHide(screen);
                return Clutter.EVENT_STOP;
            })));
            screen.dockContainer.add_action(screen.dockKeyController);
            return screen;
        }

        /** Window icon geometries follow the scroll position of the Dock. */
        _watchDockScroll(screen) {
            for (const adjustment of [screen.dockContainer.hadjustment, screen.dockContainer.vadjustment]) {
                if (adjustment)
                    screen.dockAdjustmentCleanup.add(disconnect(adjustment,
                        adjustment.connect('notify::value', () => this._updateDockIconGeometries(screen))));
            }
        }

        /** Thin reactive strip along the screen edge that reveals a hidden Dock. */
        _createDockEdge(screen) {
            screen.edge = createDockStrip({reactive: true, size: 10});
            screen.lifecycle.chrome.add(screen.edge, {trackFullscreen: true});
            screen.lifecycle.add(disconnect(screen.edge, screen.edge.connect('notify::hover', () => {
                if (screen.edge.hover) {
                    if (screen.dockCovered)
                        screen.dockPeek = true;
                    this._revealDock(screen);
                } else {
                    this._queueDockHide(screen);
                }
            })));
            screen.lifecycle.add(disconnect(screen.dockContainer, screen.dockContainer.connect('notify::hover', () => {
                if (screen.dockContainer.hover)
                    this._revealDock(screen);
                else
                    this._queueDockHide(screen);
            })));
            if (this._settings.get_boolean('dock-autohide'))
                this._hideDock(screen);
        }

        _destroyDockScreens() {
            for (const screen of this._screens) {
                screen.disposed = true;
                screen.lifecycle.destroy();
                for (const id of screen.dropSources ?? [])
                    GLib.source_remove(id);
                screen.dropSources?.clear();
                this._clearDockIconGeometry(screen);
                this._cancelDockHide(screen);
                for (const actor of [screen.edge, screen.dockReservation, screen.magnificationBackground]) {
                    if (!actor)
                        continue;
                    actor.get_parent()?.remove_child(actor);
                    actor.destroy();
                }
                // Dispose Dock children while the JS runtime is active: detaching the Dock without destroying
                // it leaves AppIcon destroy callbacks for the garbage collector.
                screen.dock?.destroy();
                screen.dock = null;
                if (screen.dockViewport) {
                    screen.dockViewport.get_parent()?.remove_child(screen.dockViewport);
                    screen.dockViewport.destroy();
                    screen.dockViewport = null;
                }
                if (screen.dockContainer) {
                    Main.ctrlAltTabManager.removeGroup?.(screen.dockContainer);
                    screen.dockContainer.get_parent()?.remove_child(screen.dockContainer);
                    screen.dockContainer.destroy();
                    screen.dockContainer = null;
                }
                screen.tooltip?.destroy();
            }
            this._screens = [];
        }

        /** Destroys and creates every Dock, then fills them; keyboard focus stays on the same item. */
        _rebuildDockScreens() {
            const focus = this._captureDockFocus();
            this._destroyDockScreens();
            this._normalizeDockAppFolders();
            this._createDockScreens();
            this._syncDockCoverageWindows();
            this._rebuildDock();
            this._syncTrashTracking();
            this._updateDockCoverage();
            this._restoreDockFocus(focus);
        }

        /** Active application highlight, attention state and window geometries, from the focused window. */
        _updateDockActiveApp() {
            const window = this._focus.focus.get().window;
            const focused = global.display.focus_window;
            if (focused)
                this._forgetAttentionWindow(focused);
            const app = window ? Shell.WindowTracker.get_default().get_window_app(window) : null;
            for (const screen of this._screens) {
                for (const button of screen.appButtons ?? []) {
                    const active = button.app === app;
                    if (button._dockActiveApp === active)
                        continue;
                    button._dockActiveApp = active;
                    if (active)
                        button.add_style_pseudo_class('active-app');
                    else
                        button.remove_style_pseudo_class('active-app');
                }
            }
            this._updateDockIconGeometries();
        }
    };
}
