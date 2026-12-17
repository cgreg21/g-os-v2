import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {rectanglesOverlap} from 'gnome-extension-framework/runtime';
import {windowPressesDockEdge} from '../models/dock-edge.ts';
import {ResourceScope} from 'gnome-extension-framework/runtime';
import {disconnect} from 'gnome-extension-framework/runtime';

export function withDockVisibility(Base) {
    return class extends Base {
        _dockWindowTrackingEnabled() {
            return this._settings.get_boolean('dock-hide-when-covered') ||
                (this._settings.get_boolean('reserve-dock-space') &&
                    this._settings.get_boolean('dock-maximize-slide'));
        }
        _trackDockCoverageWindow(window) {
            if (!window || !this._dockWindowTrackingEnabled() ||
                this._dockCoverageWindows.has(window))
                return;
            const cleanup = new ResourceScope();
            for (const signal of ['position-changed', 'size-changed'])
                cleanup.add(disconnect(window, window.connect(signal, () => this._queueDockCoverageUpdate())));
            for (const signal of ['workspace-changed', 'notify::minimized', 'notify::maximized-horizontally',
                'notify::maximized-vertically', 'notify::fullscreen'])
                cleanup.add(disconnect(window, window.connect(signal, () => this._updateDockCoverage())));
            cleanup.add(disconnect(window, window.connect('unmanaged', () => this._untrackDockCoverageWindow(window))));
            this._dockCoverageWindows.set(window, cleanup);
        }

        _untrackDockCoverageWindow(window) {
            const cleanup = this._dockCoverageWindows.get(window);
            if (!cleanup)
                return;
            this._dockCoverageWindows.delete(window);
            cleanup.dispose();
            this._updateDockCoverage();
        }

        _syncDockCoverageWindows() {
            if (!this._dockWindowTrackingEnabled()) {
                this._disconnectDockCoverageWindows();
                return;
            }
            for (const actor of global.get_window_actors())
                this._trackDockCoverageWindow(actor.meta_window);
        }

        _disconnectDockCoverageWindows() {
            if (this._dockCoverageSource)
                GLib.source_remove(this._dockCoverageSource);
            this._dockCoverageSource = 0;
            for (const cleanup of this._dockCoverageWindows?.values() ?? [])
                cleanup.dispose();
            this._dockCoverageWindows?.clear();
        }

        _queueDockCoverageUpdate() {
            if (this._dockCoverageSource)
                return;
            this._dockCoverageSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this._dockCoverageSource = 0;
                if (this._settings)
                    this._updateDockCoverage();
                return GLib.SOURCE_REMOVE;
            });
        }

        _windowCoversDock(screen, window) {
            if (!window || window.minimized ||
                window.get_window_type?.() === Meta.WindowType.DESKTOP ||
                (typeof window.showing_on_its_workspace === 'function' && !window.showing_on_its_workspace()))
                return false;
            const activeWorkspace = global.workspace_manager.get_active_workspace();
            const workspace = window.get_workspace?.();
            if (workspace && workspace !== activeWorkspace && !window.is_on_all_workspaces?.())
                return false;
            const frame = window.get_frame_rect?.();
            if (!frame || frame.width <= 0 || frame.height <= 0)
                return false;
            const [dockX, dockY] = screen.dockContainer.get_position();
            const [, preferredWidth] = screen.dockContainer.get_preferred_width(-1);
            const dockWidth = screen.dockContainer.width || preferredWidth;
            const [, preferredHeight] = screen.dockContainer.get_preferred_height(dockWidth);
            const dockHeight = screen.dockContainer.height || preferredHeight;
            // A window covers the dock when it overlaps its background, not its invisible headroom.
            return rectanglesOverlap(
                {x: frame.x, y: frame.y, width: frame.width, height: frame.height},
                this._dockSurfaceRectangle(screen, {x: dockX, y: dockY, width: dockWidth, height: dockHeight}),
            );
        }

        _updateDockCoverage() {
            if (!this._settings?.get_boolean('show-dock'))
                return;
            const hideWhenCovered = this._settings.get_boolean('dock-hide-when-covered');
            const slideForMaximized = this._settings.get_boolean('reserve-dock-space') &&
                this._settings.get_boolean('dock-maximize-slide');
            if (!hideWhenCovered && !slideForMaximized)
                return;
            const windows = global.get_window_actors().map(actor => actor.meta_window)
                .filter(window => this._dockCoverageWindows.has(window));
            for (const screen of this._screens) {
                if (!screen.dockContainer)
                    continue;
                const docked = slideForMaximized && !screen.monitor.inFullscreen &&
                    windows.some(window => this._windowPressesDock(screen, window));
                if (screen.dockDocked !== docked) {
                    screen.dockDocked = docked;
                    this._positionDock(true, screen);
                }
                if (!hideWhenCovered || screen.monitor.inFullscreen)
                    continue;
                const covered = windows.some(window => this._windowCoversDock(screen, window));
                screen.dockCovered = covered;
                if (!covered)
                    screen.dockPeek = false;
                if (covered) {
                    if (!screen.dockPeek)
                        this._hideDock(screen);
                } else if (!this._settings.get_boolean('dock-autohide') || screen.edge?.hover ||
                    screen.dockContainer.hover || this._dockHasFocus(screen)) {
                    this._revealDock(screen);
                } else if (screen.dockContainer.visible && !screen.hideSource) {
                    this._queueDockHide(screen);
                }
            }
        }

        /** A maximized or edge-tiled window leaves no room for the dock edge margin. */
        _windowPressesDock(screen, window) {
            if (!window || window.minimized || window.fullscreen ||
                window.get_monitor?.() !== screen.monitor.index ||
                (typeof window.showing_on_its_workspace === 'function' && !window.showing_on_its_workspace()))
                return false;
            if (window.maximized_horizontally && window.maximized_vertically)
                return true;
            const frame = window.get_frame_rect?.();
            return Boolean(frame) && windowPressesDockEdge(frame,
                Main.layoutManager.getWorkAreaForMonitor(screen.monitor.index), screen.position);
        }

    };
}