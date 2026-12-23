import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {DockItem} from '../models/dock-item.ts';
import {createDockWidgetFrame} from '../components/dock-widget-frame.ts';
import {appendLayoutActions} from '../../core/services/layout-menu.ts';
import {WIDGET_PANEL_WIDTH, widgetConfiguration} from '../../widget-system/models/instances.ts';
import {dockLength} from '../../widget-system/models/contract.ts';
import {createGLibTaskScheduler} from '../../core/services/glib-task-scheduler.ts';

/** Widgets of the catalog placed in the Dock: one button per enabled dock instance, kept while its layout holds. */
export function withDockWidgetInstances(Base) {
    return class extends Base {
        /** Scales a widget body down until it fits the Dock cell, and again when its style changes. */
        _fitDockContent(body, width, height, x, y) {
            const tasks = createGLibTaskScheduler();
            const fit = () => {
                body.scale_x = 1;
                body.scale_y = 1;
                body.set_size(-1, -1);
                const [minimumWidth] = body.get_preferred_width(-1);
                const referenceWidth = Math.max(width * 40 / height, minimumWidth);
                body.set_size(referenceWidth, -1);
                const [, naturalHeight] = body.get_preferred_height(referenceWidth);
                const scale = Math.min(1, height / Math.max(40, naturalHeight), width / Math.max(1, minimumWidth));
                const logicalWidth = width / scale;
                const logicalHeight = height / scale;
                body.set_size(logicalWidth, logicalHeight);
                body.scale_x = scale;
                body.scale_y = scale;
                body.set_position(x + (width - logicalWidth) / 2, y + (height - logicalHeight) / 2);
            };
            const queueFit = () => tasks.idleOnce('fit', fit);
            body.connect('style-changed', queueFit);
            body.connect('notify::mapped', () => body.mapped && fit());
            body.connect('destroy', () => tasks.destroy());
            queueFit();
        }

        /** Takes the widgets out of a Dock that is filled again: made anew, they would read their data again, and blink. */
        _takeDockWidgets(screen) {
            const widgets = new Map<string, any>();
            for (const actor of screen.dock.get_children().filter(child => child.widgetInstance)) {
                screen.dock.remove_child(actor);
                widgets.set(actor.widgetInstance.id, actor);
            }
            return widgets;
        }

        /** Places the widgets in order: `existing` are the ones of the last time. */
        _addDockWidgetInstances(screen, existing: Map<string, any>, iconSize, iconPadding) {
            for (const instance of this._instances.instances.get().filter(value => value.enabled && value.target === 'dock')) {
                const entry = this._catalog.entry(instance.widget);
                const layoutKey = JSON.stringify([iconSize, iconPadding, screen.position, instance.dockSize === 1, instance.locked,
                    entry?.manifest.version, entry?.directory, instance.config ?? {}]);
                let actor = existing.get(instance.id) ?? null;
                existing.delete(instance.id);
                if (actor && actor._dockWidgetLayoutKey !== layoutKey) {
                    actor.destroy();
                    actor = null;
                }
                if (actor) {
                    screen.shortcutMenus.push(actor.shortcutMenu);
                    screen.dock.add_child(actor);
                } else {
                    const result = this._factory.create(instance, screen.monitor,
                        {screen, iconSize, iconPadding, square: instance.dockSize === 1});
                    // The JavaScript module of the widget is still loading: the Dock is rebuilt once it is.
                    if (!result)
                        continue;
                    actor = this._wrapDockWidget(screen, instance, result, iconSize, iconPadding);
                }
                actor.widgetInstance = instance;
                actor._dockWidgetLayoutKey = layoutKey;
                actor.widgetConfig = entry ? widgetConfiguration(entry.manifest.configuration ?? [], instance.config) : {};
                actor.dockWidgetType = instance.widget;
                DockItem.for(actor, screen).setIdentity(`widget-instance:${instance.id}`, 'widget');
            }
            for (const actor of existing.values())
                actor.destroy();
        }

        /** A Dock button around the body of a catalog widget, with its detail view and actions in a menu. */
        _wrapDockWidget(screen, instance, view, iconSize, iconPadding) {
            const body = view.actor;
            const thickness = iconSize + iconPadding * 2;
            const entry = this._catalog.entry(instance.widget);
            const square = instance.dockSize === 1;
            const length = Math.round(thickness * dockLength(entry?.manifest, square));
            const horizontal = screen.position === 0;
            body.set_size(length - iconPadding * 2, iconSize);
            body.clip_to_allocation = true;
            body.set_pivot_point(0.5, 0.5);
            // A square is as long as wide: it stays upright.
            body.rotation_angle_z = horizontal || square ? 0 : screen.position === 1 ? 90 : -90;
            const {button: actor, viewport} = createDockWidgetFrame(body, {accessibleName: instance.widget,
                width: horizontal ? length : thickness, height: horizontal ? thickness : length});
            body.set_position(horizontal ? iconPadding : (thickness - length + iconPadding * 2) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            this._fitDockContent(body, length - iconPadding * 2, iconSize,
                horizontal ? iconPadding : (thickness - length + iconPadding * 2) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            const standIn = view.createStandIn(Math.round(iconSize * 0.58));
            standIn.set_position(iconPadding, iconPadding);
            standIn.set_size(actor.width - iconPadding * 2, actor.height - iconPadding * 2);
            viewport.add_child(standIn);
            screen.dock.add_child(actor);
            view.onPresence(presence => {
                body.visible = presence === 'widget';
                standIn.visible = presence === 'icon';
                actor.visible = presence !== 'absent';
                this._tasks.idle('dock-presence', () => {
                    this._positionDock();
                    this._updateDockIconGeometries();
                });
            });
            // A widget can name what it shows, like the track of the player.
            this._attachTooltip(screen, actor, () => (body.visible && body.accessible_name) || (entry?.manifest.name ?? instance.widget), {magnify: false});
            const menu = this._createShortcutMenu(screen, actor, {onOpen: () => {}});
            menu.removeAll();
            if (entry?.manifest.targets.includes('desktop')) {
                const detail = this._factory.create({...instance, target: 'desktop'}, screen.monitor, {panel: true, screen} as any);
                if (detail) {
                    detail.actor.set_width(Math.max(WIDGET_PANEL_WIDTH, Math.min(320, (entry.manifest as any).minimum?.width ?? 0)));
                    const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false, style_class: 'g-os-dock-widget-detail'});
                    item.add_child(detail.actor);
                    menu.addMenuItem(item);
                    menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                }
                menu.addAction('Configurer ce widget', () => this._manager.open('dock', instance.monitor, instance.id));
            }
            const remove = menu.addAction('Retirer ce widget', () => {
                menu.close();
                this._instances.remove(instance.id);
            });
            remove.setSensitive(this._settings.is_writable('widget-instances'));
            const removeLayoutActions = appendLayoutActions(menu, this._layout);
            actor.connect('destroy', removeLayoutActions);
            if (entry?.manifest.targets.includes('desktop'))
                actor.connect('clicked', () => actor.shortcutMenu.toggle());
            return actor;
        }
    };
}
