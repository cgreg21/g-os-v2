import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Mtk from 'gi://Mtk';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const laters = global.compositor.get_laters();

/** Icon geometry for minimize animations, badge and progress positions, and window activation from the Dock. */
export function withDockGeometry(Base) {
    return class extends Base {
        _positionNotificationBadge(button) {
            // Folders showing a preview have no icon: their badge sits on the whole button instead.
            const icon = button.icon?.icon ?? button.get_child?.();
            const container = button.get_child?.();
            const badge = button.notificationBadge;
            if (!icon || !container || !badge)
                return;
            const [iconX, iconY] = icon.get_transformed_position();
            const [iconWidth, iconHeight] = icon.get_transformed_size();
            if (iconWidth <= 0 || iconHeight <= 0)
                return;
            const [success, x, y] = container.transform_stage_point(iconX + iconWidth, iconY);
            if (!success || !Number.isFinite(x) || !Number.isFinite(y))
                return;
            const [, width] = badge.get_preferred_width(-1);
            const [, height] = badge.get_preferred_height(width);
            const allocation = badge.get_allocation_box();
            if (![width, height, allocation.x1, allocation.y1].every(Number.isFinite))
                return;
            badge.translation_x = x - allocation.x1 - width / 2;
            badge.translation_y = y - allocation.y1 - height / 2;
        }

        _positionTransferProgress(button) {
            const bar = button.progressBar;
            if (!bar || !bar.visible || button.destroyed)
                return;
            const icon = button.icon?.icon;
            if (!icon)
                return;
            const [iconX, iconY] = icon.get_transformed_position();
            const [iconWidth, iconHeight] = icon.get_transformed_size();
            const container = button.get_child();
            const [success, x, bottom] = container.transform_stage_point(iconX, iconY + iconHeight);
            const [rightSuccess, right] = container.transform_stage_point(iconX + iconWidth, iconY + iconHeight);
            const [, height] = bar.get_preferred_height(-1);
            const allocation = bar.get_allocation_box();
            if (!success || !rightSuccess || iconWidth <= 0 || iconHeight <= 0 ||
                ![x, bottom, right, height, allocation.x1, allocation.y1].every(Number.isFinite))
                return;
            bar.scale_x = (right - x) / this._settings.get_int('icon-size');
            bar.translation_x = x - allocation.x1;
            bar.translation_y = bottom - height - allocation.y1;
        }

        _updateDockIconGeometries(screen: any = null) {
            for (const candidate of screen ? [screen] : this._screens) {
                for (const button of candidate.appButtons ?? [])
                    this._queueDockIconGeometry(candidate, button);
            }
        }

        _queueDockIconGeometry(screen, button) {
            if (screen.disposed || button.destroyed)
                return;
            (screen.dockGeometryButtons ??= new Set()).add(button);
            if (screen.dockGeometrySource)
                return;
            screen.dockGeometrySource = laters.add(Meta.LaterType.BEFORE_REDRAW, () => {
                screen.dockGeometrySource = 0;
                const buttons = [...(screen.dockGeometryButtons ?? [])];
                screen.dockGeometryButtons?.clear();
                if (screen.disposed)
                    return GLib.SOURCE_REMOVE;
                const viewport = {
                    position: screen.dockContainer.get_transformed_position(),
                    size: screen.dockContainer.get_transformed_size(),
                };
                for (const candidate of buttons) {
                    if (!candidate.destroyed && candidate.get_parent() === screen.dock)
                        this._updateDockIconGeometry(screen, candidate, viewport);
                }
                return GLib.SOURCE_REMOVE;
            });
        }

        _updateDockIconGeometry(screen, button, viewport: any = null) {
            const {monitor, dockContainer} = screen;
            const [x, y] = button.get_transformed_position();
            const [width, height] = button.get_transformed_size();
            const [viewX, viewY] = viewport?.position ?? dockContainer.get_transformed_position();
            const [viewWidth, viewHeight] = viewport?.size ?? dockContainer.get_transformed_size();
            const visible = dockContainer.visible !== false && !monitor.inFullscreen &&
                x + width > viewX && x < viewX + viewWidth &&
                y + height > viewY && y < viewY + viewHeight;
            const geometry = visible && width > 0 && height > 0
                ? new Mtk.Rectangle({
                    x: Math.round(x),
                    y: Math.round(y),
                    width: Math.round(width),
                    height: Math.round(height),
                }) : null;

            const windows = button.app.get_windows();
            const activeWindows = new Set(windows);
            const screenCache = screen.dockIconGeometries ??= new Map();
            let cache = screenCache.get(button.app);
            if (!cache) {
                cache = new Map();
                screenCache.set(button.app, cache);
            }
            for (const [window, previous] of cache) {
                if (!activeWindows.has(window)) {
                    if (previous !== null && typeof window.set_icon_geometry === 'function')
                        window.set_icon_geometry(null);
                    cache.delete(window);
                }
            }
            for (const window of windows) {
                if (typeof window.get_monitor !== 'function' || typeof window.set_icon_geometry !== 'function')
                    continue;
                const target = window.get_monitor() === monitor.index ? geometry : null;
                const targetKey = target ? `${target.x}:${target.y}:${target.width}:${target.height}` : null;
                const hasPrevious = cache.has(window);
                const previous = cache.get(window);
                if (!hasPrevious || previous !== targetKey) {
                    if (targetKey !== null || (hasPrevious && previous !== null))
                        window.set_icon_geometry(target);
                    cache.set(window, targetKey);
                }
            }
        }

        _clearAppDockIconGeometry(screen, app) {
            const cache = screen.dockIconGeometries?.get(app);
            if (cache) {
                for (const [window, geometry] of cache) {
                    if (geometry !== null && typeof window.set_icon_geometry === 'function')
                        window.set_icon_geometry(null);
                }
                screen.dockIconGeometries.delete(app);
                return;
            }
            for (const window of app.get_windows()) {
                if (typeof window.set_icon_geometry !== 'function')
                    continue;
                if (typeof window.get_monitor === 'function' && window.get_monitor() === screen.monitor.index)
                    window.set_icon_geometry(null);
            }
        }

        _clearDockIconGeometry(screen) {
            if (screen.dockGeometrySource)
                laters.remove(screen.dockGeometrySource);
            screen.dockGeometrySource = 0;
            screen.dockGeometryButtons?.clear();
            for (const button of screen.appButtons ?? []) {
                this._clearAppDockIconGeometry(screen, button.app);
            }
        }

        _activateAppFromDock(app, mouseButton) {
            const cycle = this._settings.get_boolean('dock-cycle-windows');
            const filtered = this._settings.get_boolean('dock-current-workspace');
            if (Main.overview.visible ||
                (mouseButton && mouseButton !== Clutter.BUTTON_PRIMARY))
                return false;
            const modifiers = Clutter.get_current_event()?.get_state() ?? 0;
            const shortcutModifiers = Clutter.ModifierType.CONTROL_MASK |
                Clutter.ModifierType.SHIFT_MASK | Clutter.ModifierType.MOD1_MASK |
                Clutter.ModifierType.SUPER_MASK;
            if (modifiers & shortcutModifiers)
                return false;
            const workspace = global.workspace_manager.get_active_workspace();
            const matching = filtered ? this._windowsForDock(app)
                : app.get_windows().filter(window => !window.skip_taskbar && window.located_on_workspace(workspace));
            const windows = matching.filter(window => window.located_on_workspace(workspace))
                .sort((first, second) => first.get_stable_sequence() - second.get_stable_sequence());
            const focus = global.display.focus_window;
            const index = windows.indexOf(focus);
            if (index >= 0) {
                if (cycle && windows.length > 1) {
                    const target = windows[(index + 1) % windows.length];
                    if (target.minimized)
                        target.unminimize();
                    Main.activateWindow(target);
                    return true;
                }
                if (focus.minimized) {
                    focus.unminimize();
                    Main.activateWindow(focus);
                    return true;
                }
                if (focus.can_minimize?.() !== false) {
                    focus.minimize();
                    return true;
                }
            }
            const minimized = windows.find(window => window.minimized);
            if (minimized) {
                minimized.unminimize();
                Main.activateWindow(minimized);
                return true;
            }
            if (filtered && matching.length > 0) {
                const target = matching.includes(focus) ? focus
                    : matching.find(window => window.located_on_workspace(workspace) && !window.minimized) ??
                        matching.find(window => window.located_on_workspace(workspace)) ?? matching[0];
                if (target.minimized)
                    target.unminimize();
                Main.activateWindow(target);
                return true;
            }
            return false;
        }

        _cycleAppWindowFromDock(app, direction) {
            if (Main.overview.visible)
                return false;
            const workspace = global.workspace_manager.get_active_workspace();
            const filtered = this._settings.get_boolean('dock-current-workspace');
            const matching = filtered ? this._windowsForDock(app) : app.get_windows();
            const windows = matching.filter(window => !window.skip_taskbar && window.located_on_workspace(workspace))
                .sort((first, second) => first.get_stable_sequence() - second.get_stable_sequence());
            if (windows.length < 2)
                return false;
            const index = windows.indexOf(global.display.focus_window);
            const next = index < 0 ? direction > 0 ? 0 : windows.length - 1
                : (index + direction + windows.length) % windows.length;
            Main.activateWindow(windows[next]);
            return true;
        }
    };
}
