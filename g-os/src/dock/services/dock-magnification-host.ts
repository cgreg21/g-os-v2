import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import {DockMagnification} from '../models/dock-magnification.ts';
import {fitMagnificationWave, widgetZoom} from '../models/magnification-wave.ts';
import {fittedIconSize} from '../models/dock-fit.ts';
import {colorRunningDot, runningDotOffset} from './running-dot.ts';
import { animationsEnabled } from 'gnome-extension-framework/ui';

const laters = global.compositor.get_laters();


/** Half of the height of a notification badge, and a margin. */
const BADGE_OVERHANG = 10;

export function withDockMagnification(Base) {
    return class extends Base {
        /**
         * Logical size of the items of a Dock: along its axis, across it, and along it with spacing and margins. The
         * widgets without data count too: the icons keep their size when a widget comes and goes.
         */
        _measureDockRow(screen) {
            const horizontal = screen.position === 0;
            const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
            const children = screen.dock.get_children().filter(child => child.visible || child.widgetInstance);
            let items = 0;
            let crossSize = 0;
            for (const child of children) {
                const [, width] = child.get_preferred_width(-1);
                const [, height] = child.get_preferred_height(-1);
                items += (horizontal ? width : height) / scale;
                crossSize = Math.max(crossSize, (horizontal ? height : width) / scale);
            }
            const margins = horizontal ? this._settings.get_int('dock-padding-horizontal') * 2
                : this._settings.get_int('dock-padding-top') + this._settings.get_int('dock-padding-bottom');
            const length = items + this._settings.get_int('dock-item-spacing') * Math.max(0, children.length - 1) + margins;
            return {items, crossSize, length, limit: this._dockAxisLimit(screen) / scale};
        }

        /** Distance the magnification reaches on each side of the pointer, for icons of `iconSize`. */
        _magnificationReach(iconSize) {
            return (this._settings.get_int('dock-magnify-icons') + 0.5) *
                (iconSize + this._settings.get_int('dock-icon-padding') * 2 + this._settings.get_int('dock-item-spacing'));
        }

        /** The icon size that shows every item of the Dock, from the items it holds now. */
        _fittedDockIconSize(screen) {
            const maximum = this._settings.get_int('icon-size');
            const padding = this._settings.get_int('dock-icon-padding');
            const {items, length, limit} = this._measureDockRow(screen);
            const peakScale = this._settings.get_int('dock-hover-animation') === 4
                ? this._settings.get_int('dock-magnify-max') / 100 : 1;
            const headroom = size => fitMagnificationWave({peakScale, reach: this._magnificationReach(size),
                itemSize: size + padding * 2, crossSize: 0, room: limit}).axisHeadroom;
            return fittedIconSize({maximum, padding, current: screen.dockIconSize, length, items, limit, headroom});
        }

        /** Fills the Docks again when a change of margins, spacing or available space calls for another icon size. */
        _refitDocks() {
            if (this._screens.some(screen => screen.dock && this._fittedDockIconSize(screen) !== screen.dockIconSize))
                this._queueDockRebuild(true);
        }

        _applyDockMetrics(screen) {
            if (!screen.dock || !screen.dockContainer)
                return;
            const magnified = this._settings.get_int('dock-hover-animation') === 4;
            const horizontal = screen.position === 0;
            const spacing = this._settings.get_int('dock-item-spacing');
            const horizontalPadding = this._settings.get_int('dock-padding-horizontal');
            const paddingTop = this._settings.get_int('dock-padding-top');
            const paddingBottom = this._settings.get_int('dock-padding-bottom');
            // Style lengths are logical pixels while actor geometry is in stage pixels.
            const scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
            let reach = 0;
            let fit = {amplitude: 0, peakScale: 1, axisHeadroom: 0, crossHeadroom: 0};
            if (magnified) {
                const {crossSize, length, limit} = this._measureDockRow(screen);
                reach = this._magnificationReach(screen.dockIconSize);
                fit = fitMagnificationWave({
                    peakScale: this._settings.get_int('dock-magnify-max') / 100,
                    reach,
                    itemSize: screen.dockIconSize + this._settings.get_int('dock-icon-padding') * 2,
                    crossSize,
                    room: (limit - length) / 2,
                });
            }
            // The badge of the largest icon goes over its corner.
            if (magnified)
                fit = {...fit, crossHeadroom: fit.crossHeadroom + BADGE_OVERHANG};
            screen.magnificationPadding = fit.crossHeadroom * scale;
            screen.magnificationAxisPadding = fit.axisHeadroom * scale;
            screen.magnificationAmplitude = fit.amplitude;
            screen.magnificationReach = reach * scale;
            screen.magnificationPeak = fit.peakScale;
            const top = paddingTop + (horizontal ? fit.crossHeadroom : fit.axisHeadroom);
            const bottom = paddingBottom + (horizontal ? 0 : fit.axisHeadroom);
            const left = horizontalPadding +
                (horizontal ? fit.axisHeadroom : screen.position === 2 ? fit.crossHeadroom : 0);
            const right = horizontalPadding +
                (horizontal ? fit.axisHeadroom : screen.position === 1 ? fit.crossHeadroom : 0);
            screen.dockContainer.set_style(magnified ? 'padding: 0;' : '');
            screen.dock.set_style(`padding: ${top}px ${right}px ${bottom}px ${left}px; spacing: ${spacing}px;`);
            if (magnified) {
                screen.dock.clip_to_allocation = false;
            }
            this._prepareMagnificationIcons(screen, magnified ? fit.peakScale : 1);
            screen.dockContainer.clip_to_allocation = true;
            screen.magnification?.refresh();
        }

        _configureDockMagnification(screen) {
            this._applyDockMetrics(screen);
            if (this._settings.get_int('dock-hover-animation') !== 4) {
                screen.magnification?.reset();
                return;
            }
            const magnification = this._ensureDockMagnification(screen);
            // Items grow away from the screen edge and stay centred along the dock axis.
            const [pivotX, pivotY] = screen.position === 0 ? [0.5, 1] : screen.position === 1 ? [0, 0.5] : [1, 0.5];
            for (const button of screen.dock.get_children().filter(candidate => candidate.dockFocusKey)) {
                button.set_pivot_point(pivotX, pivotY);
                (button.icon?.icon ?? button.get_child()).set_pivot_point(pivotX, pivotY);
                button._dockMagnificationWake ??= button.connect('notify::hover', () => magnification.refresh());
            }
            magnification.refresh();
        }

        _ensureDockMagnification(screen) {
            if (screen.magnification)
                return screen.magnification;
            const magnification = new DockMagnification({
                requestFrame: callback => {
                    const id = laters.add(Meta.LaterType.BEFORE_REDRAW, () => {
                        callback();
                        return GLib.SOURCE_REMOVE;
                    });
                    return () => laters.remove(id);
                },
                requestPoll: callback => {
                    const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 16, () => {
                        callback();
                        return GLib.SOURCE_REMOVE;
                    });
                    return () => GLib.source_remove(id);
                },
                now: () => GLib.get_monotonic_time() / 1000,
                pointer: () => global.get_pointer(),
            }, {
                items: () => this._dockMagnificationItems(screen),
                layout: () => this._dockMagnificationLayout(screen),
                surfaceChanged: (shift, growth) => {
                    screen.magnificationStart = shift;
                    screen.magnificationGrowth = growth;
                    this._updateMagnificationBackground(screen);
                },
                itemsChanged: items => {
                    for (const actor of items as any[]) {
                        actor.zoomDockWidget?.(widgetZoom(actor.scale_x));
                        this._filterMagnifiedIcons(screen, actor);
                        this._syncDockMagnificationDecorations(actor);
                        if (actor.hover || actor.has_key_focus())
                            actor.updateDockTooltip?.();
                    }
                },
            }, screen.position !== 0);
            screen.magnification = magnification;
            screen.lifecycle.add(() => magnification.destroy());
            screen.lifecycle.connect(screen.dockContainer, 'notify::hover', () => magnification.refresh());
            const motion = St.Settings.get();
            screen.lifecycle.connect(motion, 'notify', () => magnification.refresh());
            return magnification;
        }

        /** Keeps the running dot of an application or a folder at the place the theme gives it, at any button size. */
        _attachDockDot(button, dot: St.Widget | null) {
            if (!dot)
                return;
            button._dot = dot;
            colorRunningDot(dot, this._settings.get_string('dock-running-dot-color'));
            dot.set_pivot_point(0.5, 1);
            for (const signal of ['style-changed', 'notify::allocation'])
                dot.connect(signal as any, () => this._syncDockMagnificationDecorations(button));
        }

        _syncDockMagnificationDecorations(button) {
            if (!button.notificationBadge)
                return;
            const scale = button.scale_x > 0 ? button.scale_x : 1;
            const inverse = 1 / scale;
            button.notificationBadge.set_scale(inverse, inverse);
            if (button._dot) {
                button._dot.set_scale(inverse, inverse);
                button._dot.translation_x = (button.get_child().width / 2 -
                    (button._dot.x + button._dot.width / 2)) * (1 - inverse);
                button._dot.translation_y = runningDotOffset(button._dot) * inverse;
            }
            // It is placed again when it appears.
            if (button.notificationBadge.visible)
                this._positionNotificationBadge(button);
        }

        _dockMagnificationItems(screen) {
            if (screen.disposed || !screen.dock)
                return [];
            return screen.dock.get_children().filter(actor => actor.dockFocusKey && actor.visible);
        }

        _dockMagnificationLayout(screen) {
            const {dock, dockContainer} = screen;
            if (screen.disposed || !dock || !dockContainer || dockContainer.visible === false)
                return null;
            // Reading the allocation resolves any pending relayout of the dock or its
            // content, so every geometry read during this frame is current.
            dockContainer.get_allocation_box();
            if (!dock.has_allocation())
                return null;
            const [x, y] = dockContainer.get_transformed_position();
            const [width, height] = dockContainer.get_transformed_size();
            const origin = dock.get_transformed_position();
            if (![x, y, width, height, ...origin].every(Number.isFinite))
                return null;
            const bounds = {x, y, width, height};
            const animated = animationsEnabled();
            return {
                bounds,
                surface: this._dockSurfaceRectangle(screen, bounds),
                origin,
                amplitude: screen.magnificationAmplitude ?? 0,
                reach: screen.magnificationReach ?? 0,
                duration: animated ? this._settings.get_int('dock-hover-duration') : 0,
                allowed: animated && !screen.reorder && !screen.dockHiding && !screen.monitor.inFullscreen &&
                    !(screen.shortcutMenus ?? []).some(menu => menu.isOpen) &&
                    !(screen.appButtons ?? []).some(button => button._menu?.isOpen),
            };
        }

        _dockSurfaceRectangle(screen, bounds) {
            const cross = screen.magnificationPadding ?? 0;
            const axis = screen.magnificationAxisPadding ?? 0;
            if (screen.position === 0) {
                return {x: bounds.x + axis, y: bounds.y + cross,
                    width: Math.max(0, bounds.width - axis * 2), height: Math.max(0, bounds.height - cross)};
            }
            return {x: bounds.x + (screen.position === 2 ? cross : 0), y: bounds.y + axis,
                width: Math.max(0, bounds.width - cross), height: Math.max(0, bounds.height - axis * 2)};
        }

        _prepareMagnificationIcons(screen, peakScale) {
            for (const button of screen.dock.get_children()) {
                if (!button.dockFocusKey)
                    continue;
                button._dockMagnifiedIcons = new Set();
                // A widget that g-os draws again at each size has sharp icons already: only its stand-in needs this.
                this._prepareMagnificationIcon(button.zoomDockWidget ? button.dockStandIn : button.icon?.icon ?? button.get_child(),
                    peakScale, button);
                this._filterMagnifiedIcons(screen, button);
            }
        }

        /**
         * Smooths the icons of a button for the size they are drawn at. Below half of the size of their texture, they
         * need its smaller copies; above, these copies would blur them.
         */
        _filterMagnifiedIcons(screen, button) {
            const scale = button.scale_x * global.display.get_monitor_scale(screen.monitor.index);
            for (const icon of button._dockMagnifiedIcons ?? []) {
                const filter = icon.icon_size * icon.get_resource_scale() > 2 * icon.width * scale
                    ? Clutter.ScalingFilter.TRILINEAR : Clutter.ScalingFilter.LINEAR;
                if (icon.minification_filter === filter)
                    continue;
                for (const texture of [icon, ...icon.get_children()])
                    texture.set_content_scaling_filters(filter, Clutter.ScalingFilter.LINEAR);
            }
        }

        _prepareMagnificationIcon(actor, peakScale, button) {
            if (actor instanceof St.Icon && actor.icon_size > 0) {
                const icon = actor as St.Icon & {
                    _dockMagnificationBaseSize?: number;
                    _dockMagnificationAppliedSize?: number;
                    _dockSmoothingSignal?: number;
                };
                button._dockMagnifiedIcons.add(icon);
                // A button may replace its icon, as a folder or the trash does.
                if (!icon._dockSmoothingSignal)
                    icon.connect('destroy', () => button._dockMagnifiedIcons.delete(icon));
                icon._dockSmoothingSignal ??= icon.connect('child-added', (_icon, child) =>
                    child.set_content_scaling_filters(icon.minification_filter, Clutter.ScalingFilter.LINEAR));
                if (icon.icon_size !== icon._dockMagnificationAppliedSize)
                    icon._dockMagnificationBaseSize = icon.icon_size;
                const size = icon._dockMagnificationBaseSize ?? icon.icon_size;
                // Ask the icon theme for the size the icon reaches at peak magnification, so it picks the
                // largest-resolution variant instead of upscaling a small one. Supersample at least 2x at
                // rest, so reduction and hover interpolate down from a sharper texture.
                icon._dockMagnificationAppliedSize = Math.ceil(size * Math.max(2, peakScale));
                if (icon.icon_size !== icon._dockMagnificationAppliedSize)
                    icon.icon_size = icon._dockMagnificationAppliedSize;
                icon.set_size(size, size);
            } else {
                for (const child of actor.get_children())
                    this._prepareMagnificationIcon(child, peakScale, button);
            }
        }

        _updateMagnificationBackground(screen) {
            const background = screen.magnificationBackground;
            if (!background || screen.disposed)
                return;
            // Both actors share the same parent, so parent coordinates stay valid while the dock slides.
            const [x, y] = screen.dockContainer.get_position();
            const [width, height] = screen.dockContainer.get_size();
            const shift = screen.magnificationStart ?? 0;
            const growth = screen.magnificationGrowth ?? 0;
            if (![x, y, width, height, shift, growth].every(Number.isFinite))
                return;
            const surface = this._dockSurfaceRectangle(screen, {x, y, width, height});
            if (surface.width <= 0 || surface.height <= 0)
                return;
            const horizontal = screen.position === 0;
            const glide = screen.dockGlideEdges ?? {start: 0, end: 0};
            const start = Math.round((horizontal ? surface.x : surface.y) + shift + glide.start);
            const end = Math.round((horizontal ? surface.x + surface.width : surface.y + surface.height) +
                shift + growth + glide.end);
            const geometry = horizontal
                ? {x: start, y: Math.round(surface.y), width: end - start, height: Math.round(surface.height)}
                : {x: Math.round(surface.x), y: start, width: Math.round(surface.width), height: end - start};
            if (screen.magnificationBackgroundGeometry && Object.entries(geometry).every(
                ([key, value]) => screen.magnificationBackgroundGeometry[key] === value))
                return;
            screen.magnificationBackgroundGeometry = geometry;
            background.set_position(geometry.x, geometry.y);
            background.set_size(geometry.width, geometry.height);
        }

        _animateDockLaunch(button) {
            if (!this._settings.get_boolean('dock-launch-animation'))
                return;
            const icon = button.icon?.icon ?? button.get_child();
            if (!animationsEnabled()) {
                button.dockLaunchAnimating = false;
                icon.ease({
                    scale_x: 1,
                    scale_y: 1,
                    translation_y: 0,
                    duration: 0,
                    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                });
                button._dockHoverAnimationUpdate?.(true);
                return;
            }
            if (button.dockLaunchAnimating)
                return;
            button.dockLaunchAnimating = true;
            icon.remove_all_transitions();
            const duration = this._settings.get_int('dock-launch-duration');
            const liftDuration = Math.round(duration * 100 / 520);
            const strength = this._settings.get_int('dock-launch-strength') / 100;
            icon.ease({
                scale_x: 0.82 + 0.18 * (1 - strength),
                scale_y: 0.72 + 0.28 * (1 - strength),
                translation_y: -12 * strength,
                duration: liftDuration,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD,
                onComplete: () => {
                    if (button.destroyed)
                        return;
                    icon.ease({
                        scale_x: 1,
                        scale_y: 1,
                        translation_y: 0,
                        duration: duration - liftDuration,
                        mode: Clutter.AnimationMode.EASE_OUT_BOUNCE,
                        onComplete: () => {
                            button.dockLaunchAnimating = false;
                            button._dockHoverAnimationUpdate?.(true);
                        },
                    });
                },
            });
        }

    };
}
