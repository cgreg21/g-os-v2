import {conceal, reveal} from '../../common/services/motion.ts';
import {parseCustomColor} from '../../common/services/custom-color.ts';
import {edgeBorderStyle} from '../../common/models/edge-border.ts';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {DockWindowPreview} from './window-previews.ts';
import {DockItem} from '../models/dock-item.ts';
import {DOCK_BACKGROUND_CUSTOM, DOCK_BACKGROUND_TRANSPARENT, dockBackgroundHasColor, dockBackgroundStyle, dockBadgeStyle} from '../models/dock-background.ts';
import {RoundedBackdrop} from '../../core/services/rounded-backdrop.ts';
import {disconnect} from 'gnome-extension-framework/runtime';
import {createDockBackground} from '../components/dock-frame.ts';
import {colorRunningDot} from './running-dot.ts';
import {setIconShadows} from '../../common/services/icon-shadow.ts';
import {accentColor, onAccentColor} from '../../common/services/accent-color.ts';

export function withDockAppearance(Base) {
    return class extends Base {
        _attachTooltip(screen, button, text, {magnify = true, scroll = true} = {}) {
            this._attachHoverHighlight(screen, button);
            if (magnify)
                this._attachMagnification(screen, button, button.icon?.icon ?? button.get_child());
            setIconShadows(button, this._settings.get_boolean('dock-icons-shadow'));
            const update = (coordinates: any = null) => {
                if (button.windowPreview?.isOpen) {
                    conceal(screen.tooltip);
                    return;
                }
                const hovered = button.hover && (!button.shouldShowTooltip || button.shouldShowTooltip());
                const focused = button.has_key_focus() && !button._menu?.isOpen && !button.shortcutMenu?.isOpen;
                if (!hovered && !focused) {
                    conceal(screen.tooltip);
                    return;
                }
                const tooltipText = typeof text === 'function' ? text() : text;
                if (screen.tooltip.text !== tooltipText) {
                    screen.tooltip.text = tooltipText;
                    screen.tooltipMeasureText = null;
                }
                if (!screen.tooltipMeasureSignal) {
                    screen.tooltipMeasureSignal = screen.tooltip.connect('style-changed', () => {
                        screen.tooltipMeasureText = null;
                    });
                    screen.lifecycle.add(disconnect(screen.tooltip, screen.tooltipMeasureSignal));
                }
                reveal(screen.tooltip);
                const [buttonX, buttonY] = coordinates ?? button.get_transformed_position();
                const [buttonWidth, buttonHeight] = button.get_transformed_size();
                if (screen.tooltipMeasureText !== tooltipText) {
                    const [, width] = screen.tooltip.get_preferred_width(-1);
                    const [, height] = screen.tooltip.get_preferred_height(width);
                    screen.tooltipMeasureText = tooltipText;
                    screen.tooltipMeasureWidth = width;
                    screen.tooltipMeasureHeight = height;
                }
                const width = screen.tooltipMeasureWidth;
                const height = screen.tooltipMeasureHeight;
                const {monitor} = screen;
                let x = buttonX + (buttonWidth - width) / 2;
                let y = buttonY - height - 8;
                if (screen.position === 1) {
                    x = buttonX + buttonWidth + 8;
                    y = buttonY + (buttonHeight - height) / 2;
                } else if (screen.position === 2) {
                    x = buttonX - width - 8;
                    y = buttonY + (buttonHeight - height) / 2;
                }
                screen.tooltip.set_position(
                    Math.round(Math.max(monitor.x, Math.min(x, monitor.x + monitor.width - width))),
                    Math.round(Math.max(monitor.y, Math.min(y, monitor.y + monitor.height - height))));
            };
            const item = DockItem.for(button, screen).setTooltip(update);
            item.configureActions({
                Clutter,
                onHover: () => update(),
                onFocusIn: () => update(scroll ? this._scrollDockButtonIntoView(screen, button) : null),
                onFocusOut: () => update(),
                onClick: () => conceal(screen.tooltip),
            });
            if (button.app && this._settings.get_boolean('dock-window-previews')) {
                button.windowPreview = new DockWindowPreview(button, screen, {
                    uiGroup: Main.uiGroup,
                    getWindows: () => this._windowsForDock(button.app),
                    getDelay: () => this._settings.get_int('dock-window-preview-delay'),
                    allowed: () => !screen.disposed && !screen.monitor.inFullscreen && !screen.reorder &&
                        screen.dockContainer.visible !== false && !Main.overview.visible && Main.sessionMode?.currentMode !== 'unlock-dialog' &&
                        !button._menu?.isOpen && !(screen.shortcutMenus ?? []).some(menu => menu.isOpen),
                    activate: window => Main.activateWindow(window), timestamp: () => global.get_current_time(),
                    onOpen: () => {
                        for (const other of this._screens) {
                            for (const candidate of other.appButtons ?? []) {
                                if (candidate !== button)
                                    candidate.windowPreview?.close();
                            }
                        }
                        conceal(screen.tooltip);
                        this._revealDock(screen);
                    },
                    onClose: () => { if (!screen.disposed) this._queueDockHide(screen); },
                });
                const overviewSignal = Main.overview.connect('showing', () => button.windowPreview.close());
                button.connect('destroy', () => Main.overview.disconnect(overviewSignal));
            }
        }

        _scrollDockButtonIntoView(screen, button) {
            const horizontal = screen.position === 0;
            const adjustment = horizontal ? screen.dockContainer.hadjustment : screen.dockContainer.vadjustment;
            if (!adjustment || adjustment.page_size <= 0)
                return null;
            const [buttonX, buttonY] = button.get_transformed_position();
            const [viewX, viewY] = screen.dockContainer.get_transformed_position();
            const [width, height] = button.get_transformed_size();
            const begin = horizontal ? buttonX - viewX : buttonY - viewY;
            const extent = horizontal ? width : height;
            const delta = begin < 0 || extent > adjustment.page_size
                ? begin : Math.max(0, begin + extent - adjustment.page_size);
            const previous = adjustment.value;
            adjustment.value = Math.max(adjustment.lower,
                Math.min(adjustment.upper - adjustment.page_size, previous + delta));
            const shift = adjustment.value - previous;
            return horizontal ? [buttonX - shift, buttonY] : [buttonX, buttonY - shift];
        }

        /** The button's style: its padding, and the GNOME-style highlight while it is hovered or focused. */
        _styleDockButton(button, padding = this._settings.get_int('dock-icon-padding')) {
            button.set_style(`padding: ${padding}px;${this._dockHighlightStyle(button)}`);
        }

        _dockHighlightStyle(button) {
            if (!this._settings.get_boolean('dock-hover-highlight') || !(button.hover || button.has_key_focus()))
                return '';
            const alpha = this._settings.get_int('dock-hover-highlight-opacity') / 100;
            const radius = this._settings.get_int('dock-hover-highlight-radius');
            return ` background-color: rgba(255, 255, 255, ${alpha}); border-radius: ${radius}px;`;
        }

        _attachHoverHighlight(screen, button) {
            if (button._dockHighlightUpdate)
                return;
            let applied = '';
            const update = () => {
                if (!button.get_stage())
                    return;
                const style = this._dockHighlightStyle(button);
                if (style === applied)
                    return;
                applied = style;
                this._styleDockButton(button);
            };
            button._dockHighlightUpdate = update;
            screen.hoverAnimationUpdates.add(update);
            button.connect('notify::hover', () => update());
            button.connect('key-focus-in', () => update());
            button.connect('key-focus-out', () => update());
            button.connect('destroy', () => screen.hoverAnimationUpdates.delete(update));
        }

        _attachMagnification(screen, button, icon) {
            const animation = this._settings.get_int('dock-hover-animation');
            if (animation === 0 || animation === 4)
                return;
            const motion = St.Settings.get();
            icon.set_pivot_point(0.5, 0.5);
            const update = (soft = false) => {
                // Hover notifications can fire while the Dock is temporarily reparented.
                // Never ask St to animate an icon until its button is back on the stage.
                if (!button.get_stage())
                    return;
                const animation = this._settings.get_int('dock-hover-animation');
                const hoverDuration = this._settings.get_int('dock-hover-duration');
                const strength = this._settings.get_int('dock-hover-strength') / 100;
                const reduced = 'ReducedMotion' in St &&
                    (motion.reduced_motion ?? motion.reducedMotion) === St.ReducedMotion.REDUCE;
                const animated = motion.enable_animations && !reduced;
                if (button.dockLaunchAnimating)
                    return;
                const engaged = animated && (button.hover || button.has_key_focus());
                const state = `${animation}:${animated}:${engaged}:${hoverDuration}:${strength}`;
                if (button._dockHoverState === state && !soft)
                    return;
                button._dockHoverState = state;
                let scale = 1;
                let translationY = 0;
                let duration = animated ? hoverDuration : 0;
                let mode = engaged ? Clutter.AnimationMode.EASE_OUT_QUAD : Clutter.AnimationMode.EASE_IN_OUT_QUAD;
                if (engaged) {
                    if (animation === 1) {
                        scale = 1 + 0.18 * strength;
                    } else if (animation === 2) {
                        scale = 1 + 0.08 * strength;
                        translationY = -8 * strength;
                        duration = Math.round(hoverDuration * 150 / 180);
                    } else if (animation === 3) {
                        scale = 1 + 0.12 * strength;
                        translationY = -4 * strength;
                        if (!soft) {
                            duration = hoverDuration * 2;
                            mode = Clutter.AnimationMode.EASE_OUT_BOUNCE;
                        }
                    }
                }
                icon.ease({
                    scale_x: scale,
                    scale_y: scale,
                    translation_y: translationY,
                    duration,
                    mode,
                });
            };
            button._dockHoverAnimationUpdate = update;
            screen.hoverAnimationUpdates.add(update);
            button.connect('notify::hover', () => update());
            button.connect('key-focus-in', () => update());
            button.connect('key-focus-out', () => update());
            const id = motion.connect('notify', update as any);
            button.connect('destroy', () => {
                motion.disconnect(id);
                icon.remove_all_transitions();
            });
        }

        _setDockInteraction(screen, enabled) {
            const transparent = this._settings.get_int('dock-background-mode') === DOCK_BACKGROUND_TRANSPARENT;
            const magnifying = this._settings.get_int('dock-hover-animation') === 4;
            const isDockButton = actor => {
                if (!actor)
                    return false;
                if (actor instanceof St.Button)
                    return true;
                if (actor.dockFocusKey || actor.dockWidgetType)
                    return true;
                if (typeof actor.has_style_class_name === 'function' && actor.has_style_class_name('g-os-dock-item'))
                    return true;
                return false;
            };
            const isDockShellActor = actor => actor === screen.dockContainer || actor === screen.dockViewport || actor === screen.dock;
            const actors = [screen.dockContainer, screen.dockViewport, screen.dock, screen.magnificationBackground];
            for (const actor of actors) {
                if (!actor)
                    continue;
                const interactive = actor === screen.magnificationBackground ? false :
                    actor === screen.dockContainer ? enabled && !magnifying :
                    isDockShellActor(actor) ? false : enabled || isDockButton(actor);
                if ('reactive' in actor)
                    actor.reactive = interactive;
                if ('track_hover' in actor)
                    actor.track_hover = interactive || (isDockShellActor(actor) && (enabled && !transparent));
            }
            if (screen.magnificationBackground) {
                screen.magnificationBackground.reactive = false;
                screen.magnificationBackground.track_hover = false;
            }
            const visit = actor => {
                if (!actor || typeof actor.get_children !== 'function')
                    return;
                for (const child of actor.get_children()) {
                    const interactive = child === screen.magnificationBackground ? false :
                        isDockShellActor(child) ? false : transparent ? isDockButton(child) : enabled || isDockButton(child);
                    if ('reactive' in child)
                        child.reactive = interactive;
                    if ('track_hover' in child)
                        child.track_hover = interactive || (isDockShellActor(child) && (enabled && !transparent));
                    visit(child);
                }
            };
            visit(screen.dockViewport ?? screen.dock);
            visit(screen.dockContainer);
        }

        _configureDockBackground(screen) {
            // GNOME themes scope .dash-background to a #dash ancestor.
            const background = createDockBackground(screen.dockContainer.visible !== false);
            screen.magnificationBackground = background.root;
            screen.dockBackgroundTheme = background.theme;
            screen.dockBackgroundSurface = background.surface;
            screen.lifecycle.chrome?.add(screen.magnificationBackground, {trackFullscreen: true});
            Main.uiGroup.set_child_below_sibling(screen.magnificationBackground, screen.dockContainer);
            if (this._settings.get_boolean('dock-blur')) {
                screen.dockBlur = new RoundedBackdrop();
                screen.dockBlur.blurRadius = this._settings.get_int('dock-blur-radius');
                screen.magnificationBackground.add_effect_with_name('g-os-dock-blur', screen.dockBlur);
            }
            screen.lifecycle.add(disconnect(screen.dockBackgroundTheme,
                screen.dockBackgroundTheme.connect('style-changed', () => this._syncDockAppearance(screen))));
            this._syncDockAppearance(screen);
            this._syncDockBadges(screen);
            screen.lifecycle.add(onAccentColor(() => this._syncDockBadges(screen)));
            const update = () => {
                if (screen.disposed || screen.magnificationBackgroundSource)
                    return;
                screen.magnificationBackgroundSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                    this._updateMagnificationBackground(screen);
                    screen.magnificationBackgroundSource = 0;
                    return GLib.SOURCE_REMOVE;
                });
            };
            screen.lifecycle.add(disconnect(screen.dockContainer,
                screen.dockContainer.connect('notify::allocation', update)));
            screen.lifecycle.add(disconnect(screen.dock,
                screen.dock.connect('notify::allocation', update)));
            screen.lifecycle.add(() => {
                if (screen.magnificationBackgroundSource)
                    GLib.source_remove(screen.magnificationBackgroundSource);
                screen.magnificationBackgroundSource = 0;
            });
        }

        /** The style of the notification badges: the GNOME accent colour, as libadwaita draws it. */
        _dockBadgeStyle() {
            return dockBadgeStyle(accentColor());
        }

        _syncDockBadges(screen) {
            const style = this._dockBadgeStyle();
            const visit = actor => {
                if (actor.notificationBadge)
                    actor.notificationBadge.set_style(style);
                for (const child of actor.get_children?.() ?? [])
                    visit(child);
            };
            if (screen.dock)
                visit(screen.dock);
        }

        _syncDockAppearance(screen) {
            if (!screen.dock || !screen.dockBackgroundSurface || !screen.dockBackgroundTheme)
                return;
            const mode = this._settings.get_int('dock-background-mode');
            const themeColor = screen.dockBackgroundTheme.get_theme_node().get_background_color();
            const color = mode === DOCK_BACKGROUND_CUSTOM
                ? parseCustomColor(this._settings.get_string('dock-background-color')) ?? themeColor
                : themeColor;
            screen.dockBackgroundSurface.set_style(dockBackgroundStyle({
                radius: this._settings.get_int('dock-border-radius'),
                mode,
                border: edgeBorderStyle(this._settings.get_boolean('dock-show-border'),
                    this._settings.get_int('dock-border-width'), this._settings.get_string('dock-border-color')),
                showShadow: this._settings.get_boolean('dock-show-shadow'),
                blur: this._settings.get_boolean('dock-blur'),
            }, color));
            if (screen.dockBlur) {
                screen.dockBlur.enabled = dockBackgroundHasColor(mode, color);
                screen.dockBlur.cornerRadius = this._settings.get_int('dock-border-radius') *
                    St.ThemeContext.get_for_stage(global.stage).scale_factor;
                screen.dockBlur.queue_repaint();
            }
            this._setDockInteraction(screen, screen.dockContainer.visible !== false &&
                screen.dockContainer.opacity > 0);
            const iconShadow = this._settings.get_boolean('dock-icons-shadow');
            const dotColor = this._settings.get_string('dock-running-dot-color');
            for (const child of screen.dock?.get_children?.() ?? []) {
                setIconShadows(child, iconShadow);
                if (child._dot)
                    colorRunningDot(child._dot, dotColor);
            }
        }

    };
}
