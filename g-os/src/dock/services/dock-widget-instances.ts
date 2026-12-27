import { createTaskScheduler } from 'gnome-extension-framework/ui';
import {DockItem} from '../models/dock-item.ts';
import {emptyStyles} from '../../common/services/style-looks.ts';
import {createDockWidgetFrame} from '../components/dock-widget-frame.ts';
import {fillWidgetDetails} from '../../widget-details/services/widget-details-menu.ts';
import {addedRevision} from '../../widget-system/models/collections.ts';
import {widgetConfiguration} from '../../widget-system/models/instances.ts';
import {dockLength} from '../../widget-system/models/contract.ts';

/** Widgets of the catalog placed in the Dock: one button per enabled dock instance, kept while its layout holds. */
export function withDockWidgetInstances(Base) {
    return class extends Base {
        /**
         * Scales a widget body down until it fits the Dock cell, and again when its style changes. The returned function
         * places it again once it is drawn `zoom` times larger: everything in it is, so nothing is measured.
         */
        _fitDockContent(body, width, height, x, y) {
            const tasks = createTaskScheduler();
            let zoom = 1;
            let scale = 1;
            const place = () => {
                const logicalWidth = width / scale * zoom;
                const logicalHeight = height / scale * zoom;
                body.set_size(logicalWidth, logicalHeight);
                body.scale_x = scale / zoom;
                body.scale_y = scale / zoom;
                body.set_position(x + (width - logicalWidth) / 2, y + (height - logicalHeight) / 2);
            };
            const fit = () => {
                // Back at rest, the style changes once more, and the body is measured then.
                if (zoom !== 1)
                    return;
                body.scale_x = 1;
                body.scale_y = 1;
                body.set_size(-1, -1);
                const [minimumWidth] = body.get_preferred_width(-1);
                const referenceWidth = Math.max(width * 40 / height, minimumWidth);
                body.set_size(referenceWidth, -1);
                const [, naturalHeight] = body.get_preferred_height(referenceWidth);
                scale = Math.min(1, height / Math.max(40, naturalHeight), width / Math.max(1, minimumWidth));
                place();
            };
            const queueFit = () => tasks.idleOnce('fit', fit);
            body.connect('style-changed', queueFit);
            body.connect('notify::mapped', () => body.mapped && fit());
            body.connect('destroy', () => tasks.destroy());
            queueFit();
            return (next: number) => {
                zoom = next;
                place();
            };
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
                    entry?.manifest.version, entry?.directory, addedRevision(entry, instance.config ?? {}), instance.config ?? {}]);
                let actor = existing.get(instance.id) ?? null;
                existing.delete(instance.id);
                if (actor && actor._dockWidgetLayoutKey !== layoutKey) {
                    actor.destroy();
                    actor = null;
                }
                if (actor) {
                    screen.shortcutMenus.push(actor.shortcutMenu, ...actor.detailsMenu ? [actor.detailsMenu] : []);
                    // Clutter shows what is added: a widget without data would take its place again, empty.
                    const {visible} = actor;
                    screen.dock.add_child(actor);
                    actor.visible = visible;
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
            const placeZoomed = this._fitDockContent(body, length - iconPadding * 2, iconSize,
                horizontal ? iconPadding : (thickness - length + iconPadding * 2) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            const standIn = view.createStandIn(Math.round(iconSize * 0.58));
            standIn.set_position(iconPadding, iconPadding);
            standIn.set_size(actor.width - iconPadding * 2, actor.height - iconPadding * 2);
            viewport.add_child(standIn);
            actor.dockStandIn = standIn;
            actor.dockWidgetBody = body;
            if (view.zoom) {
                let current = 1;
                actor.zoomDockWidget = (zoom: number) => {
                    if (zoom === current)
                        return;
                    current = zoom;
                    view.zoom(zoom);
                    placeZoomed(zoom);
                };
            }
            emptyStyles(actor);
            screen.dock.add_child(actor);
            view.onPresence(presence => {
                body.visible = presence === 'widget';
                standIn.visible = presence === 'icon';
                actor.visible = presence !== 'absent';
                this._queueDockRehearsal(screen);
                this._tasks.idle('dock-presence', () => {
                    this._positionDock();
                    this._updateDockIconGeometries();
                });
            });
            // A widget can name what it shows, like the track of the player.
            this._attachTooltip(screen, actor, () => (body.visible && body.accessible_name) || (entry?.manifest.name ?? instance.widget), {magnify: false});
            this._attachDockWidgetMenus(screen, actor, instance);
            return actor;
        }

        /** The left click shows what the widget has to say, the right click changes the widget. */
        _attachDockWidgetMenus(screen, actor, instance) {
            const details = this._createShortcutMenu(screen, actor, {onOpen: () => {}, contextual: false});
            details.removeAll();
            if (fillWidgetDetails(details, this._deps, instance, screen.monitor)) {
                actor.detailsMenu = details;
                actor.connect('clicked', () => details.toggle());
            } else {
                screen.shortcutMenus.splice(screen.shortcutMenus.indexOf(details), 1);
                details.destroy();
            }
            const menu = this._createShortcutMenu(screen, actor, {onOpen: () => {}});
            menu.removeAll();
            menu.addAction('Configurer ce widget', () => this._manager.open('dock', instance.monitor, instance.id));
            const remove = menu.addAction('Retirer ce widget', () => {
                menu.close();
                this._instances.remove(instance.id);
            });
            remove.setSensitive(this._settings.is_writable('widget-instances'));
        }
    };
}
