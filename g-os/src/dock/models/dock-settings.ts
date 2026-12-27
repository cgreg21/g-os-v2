import {ResourceScope} from 'gnome-extension-framework/runtime';
import {resolveSettingsEffects} from '../../common/models/settings-effects.ts';
import {createDockViewport} from '../components/dock-frame.ts';

/**
 * Settings changes applied to the existing Docks when possible (sizes, spacing, appearance, animations); any
 * other change rebuilds them.
 */
export function withDockSettings(Base) {
    return class extends Base {
        _queueDockSettings(key) {
            (this._pendingDockKeys ??= new Set()).add(key);
            this._tasks.idle('dock-settings', () => {
                const keys = this._pendingDockKeys;
                this._pendingDockKeys = null;
                if (!this._applyDockLiveSettings(keys))
                    this._rebuildDockScreens();
            });
        }

        _applyDockLiveSettings(keys) {
            if (!keys?.size || !this._screens.length)
                return false;
            const effective = new Set<string>(keys);
            if (effective.has('dock-position') && this._screens.every(screen => screen.position === this._settings.get_int('dock-position')))
                effective.delete('dock-position');
            if (effective.has('dock-folders') && this._sameDockFolders())
                effective.delete('dock-folders');
            if (!effective.size)
                return true;
            const effects = resolveSettingsEffects(effective);
            if (!effects)
                return false;
            const paddingChanged = effects.has('dock-padding');
            // Without an order, what is not an application goes back to its usual place.
            const unordered = effects.has('dock-order') && this._settings.get_strv('dock-item-order').length === 0;
            const rebuild = effects.has('dock-rebuild') || unordered;
            if (paddingChanged && this._screens.some(screen => screen.dock?.get_children().some(button => button.dockWidgetType)))
                return false;
            for (const screen of this._screens) {
                if (!screen.dock)
                    continue;
                if (effects.has('dock-appearance'))
                    this._syncDockAppearance(screen);
                if (paddingChanged) {
                    const padding = this._settings.get_int('dock-icon-padding');
                    for (const button of screen.dock.get_children()) {
                        if (button.dockFocusKey && button.has_style_class_name?.('g-os-dock-item'))
                            this._styleDockButton(button, padding);
                    }
                }
                if (effects.has('dock-metrics') && !rebuild)
                    this._applyDockMetrics(screen);
                if (keys.has('dock-hover-animation'))
                    this._syncDockViewport(screen);
            }
            if (rebuild) {
                this._rebuildDock();
            } else {
                // The items are the same ones: they only change places.
                if (effects.has('dock-order'))
                    this._queueDockRebuild(true);
                if (effects.has('dock-hover')) {
                    for (const screen of this._screens) {
                        for (const update of screen.hoverAnimationUpdates)
                            update(true);
                    }
                }
                if (effects.has('dock-position'))
                    this._positionDock();
                if (effects.has('dock-geometries'))
                    this._updateDockIconGeometries();
                if (effects.has('dock-metrics'))
                    this._refitDocks();
            }
            if (effects.has('active-app'))
                this._updateDockActiveApp();
            return true;
        }

        /** The folders of the setting are those of the Docks, that have an order of their own. */
        _sameDockFolders(): boolean {
            const wanted = [...this._settings.get_strv('dock-folders')].sort().join('\n');
            return this._settings.get_strv('dock-item-order').length > 0 && this._screens.every(screen =>
                (screen.folderButtons ?? []).map(button => button.folderUri).filter(Boolean).sort().join('\n') === wanted);
        }

        /** The "Agrandissement" hover animation needs a viewport around the Dock; others do not. */
        _syncDockViewport(screen) {
            if (Boolean(screen.dockViewport) === (this._settings.get_int('dock-hover-animation') === 4))
                return;
            screen.dockAdjustmentCleanup.dispose();
            screen.dockAdjustmentCleanup = new ResourceScope();
            screen.dockContainer.set_child(null);
            if (screen.dockViewport) {
                screen.dockViewport.remove_child(screen.dock);
                screen.dockViewport.destroy();
                screen.dockViewport = null;
            } else {
                screen.dockViewport = createDockViewport(screen.dock);
            }
            screen.dockContainer.set_child(screen.dockViewport ?? screen.dock);
            for (const update of screen.hoverAnimationUpdates)
                update(true);
            this._watchDockScroll(screen);
        }
    };
}
