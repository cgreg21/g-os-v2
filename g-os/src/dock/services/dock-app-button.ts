import {conceal, reveal} from '../../common/services/motion.ts';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import * as AppDisplay from 'resource:///org/gnome/shell/ui/appDisplay.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {DockItem} from '../models/dock-item.ts';
import type St from 'gi://St';
import {mountActor, mountShellView} from 'gnome-extension-framework/ui';
import {DockAppBadge} from '../components/dock-app-badge.ts';
import {DockTransferProgress} from '../components/dock-transfer-progress.ts';

/** The Dock button of one application: the Shell AppIcon with its badge, progress bar, tooltip and menu. */
export function withDockAppButton(Base) {
    return class extends Base {
        _createDockAppButton(screen, app, iconSize, iconPadding) {
            const button = new AppDisplay.AppIcon(app, {
                setSizeManually: true,
                showLabel: false,
                isDraggable: false,
                popupMenuSide: screen.popupSide,
            }) as any;
            button.add_style_class_name('g-os-dock-item');
            DockItem.for(button, screen).setIdentity(`app:${app.get_id()}`, 'application')
                .setContextMenu(button._menu, '_menu');
            button.accessible_name = this._appDescription(app, screen);
            if (app.state === Shell.AppState.STARTING)
                button.add_style_pseudo_class('starting');
            button.icon.setIconSize(iconSize);
            this._styleDockButton(button, iconPadding);
            const updateIconGeometry = () => this._queueDockIconGeometry(screen, button);
            button.connect('notify::allocation', updateIconGeometry);
            button.connect('destroy', () => this._clearAppDockIconGeometry(screen, app));
            const nativeAnimateLaunch = button.animateLaunch?.bind(button) ?? (() => {});
            button.animateLaunch = () => {
                if (!this._settings.get_boolean('dock-launch-animation'))
                    return;
                const mode = this._settings.get_int('dock-launch-mode');
                if (mode === 1 || (mode === 0 && this._settings.get_int('dock-hover-animation') === 3))
                    this._animateDockLaunch(button);
                else
                    nativeAnimateLaunch();
            };
            const activate = button.activate.bind(button);
            button.activate = mouseButton => {
                if (!this._activateAppFromDock(app, mouseButton))
                    activate(mouseButton);
            };
            button.connect('scroll-event', (actor, event) => {
                if (button._menu?.isOpen)
                    return Clutter.EVENT_PROPAGATE;
                const direction = event.get_scroll_direction();
                const delta = direction === Clutter.ScrollDirection.UP ? -1
                    : direction === Clutter.ScrollDirection.DOWN ? 1 : 0;
                if (delta === 0)
                    return Clutter.EVENT_PROPAGATE;
                return this._cycleAppWindowFromDock(app, delta)
                    ? Clutter.EVENT_STOP : Clutter.EVENT_PROPAGATE;
            });
            button.notificationBadge = mountActor<St.Label>(DockAppBadge, {});
            button.notificationBadge.set_style(this._dockBadgeStyle());
            button.notificationBadge.set_pivot_point(0.5, 0.5);
            button._dot?.set_pivot_point(0.5, 1);
            button._dot?.connect('style-changed', () => this._syncDockMagnificationDecorations(button));
            button._dot?.connect('notify::allocation', () => this._syncDockMagnificationDecorations(button));
            button.get_child().add_child(button.notificationBadge);
            let badgePositionSource = 0;
            const positionBadge = () => {
                this._positionNotificationBadge(button);
                this._positionTransferProgress(button);
                if (!badgePositionSource) {
                    badgePositionSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                        badgePositionSource = 0;
                        this._positionNotificationBadge(button);
                        this._positionTransferProgress(button);
                        return GLib.SOURCE_REMOVE;
                    });
                }
            };
            for (const signal of ['notify::allocation', 'notify::scale-x', 'notify::scale-y',
                'notify::translation-x', 'notify::translation-y'])
                button.icon.icon.connect(signal as any, positionBadge);
            button.get_child().connect('notify::allocation', positionBadge);
            button.notificationBadge.connect('notify::allocation', positionBadge);
            button.connect('destroy', () => {
                if (badgePositionSource)
                    GLib.source_remove(badgePositionSource);
                badgePositionSource = 0;
            });
            const progress = mountShellView(DockTransferProgress, {width: iconSize}).instance.parts;
            button.progressBar = progress.bar;
            button.progressFill = progress.fill;
            button.get_child().add_child(button.progressBar);
            button.progressBar.connect('notify::allocation', positionBadge);
            this._attachTooltip(screen, button, () => this._appDescription(app, screen));
            let summarySignal = 0;
            const updateSummary = () => {
                const count = this._windowsForDock(app).length;
                if (!button.windowSummary) {
                    button.windowSummary = new PopupMenu.PopupMenuItem('', {reactive: false, can_focus: false});
                    button._menu.addMenuItem(button.windowSummary, 0);
                }
                button.windowSummary.label.text = `${count} fenêtre${count === 1 ? '' : 's'} dans ce Dock`;
                button.windowSummary.accessible_name = button.windowSummary.label.text;
                this._updateNotificationCounts();
            };
            const disconnectSummary = () => {
                if (summarySignal)
                    app.disconnect(summarySignal);
                summarySignal = 0;
            };
            button.connect('menu-state-changed', (actor, opened) => {
                if (screen.disposed) {
                    disconnectSummary();
                    return;
                }
                conceal(screen.tooltip);
                if (opened) {
                    button._menu.actor.add_style_class_name('g-os-popup');
                    this._revealDock(screen);
                    updateSummary();
                    if (!summarySignal)
                        summarySignal = app.connect('windows-changed', updateSummary);
                } else {
                    disconnectSummary();
                    this._finishDockMenu(screen);
                    this._queueDockHide(screen);
                }
            });
            button.connect('destroy', disconnectSummary);
            return button;
        }
    };
}
