import GLib from 'gi://GLib';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {DockItem} from '../models/dock-item.ts';
import {createDockWidgetFrame} from '../components/dock-widget-frame.ts';
import {appendLayoutActions} from '../../core/services/layout-menu.ts';
import {widgetConfiguration} from '../../widget-system/models/instances.ts';

/** Widgets of the catalog placed in the Dock: one button per enabled dock instance, kept while its layout holds. */
export function withDockWidgetInstances(Base) {
    return class extends Base {
        /** Scales a widget body down until it fits the Dock cell, and again when its style changes. */
        _fitDockContent(body, width, height, x, y) {
            let source = 0;
            let disposed = false;
            const fit = () => {
                if (disposed)
                    return;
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
            const queueFit = () => {
                if (!source && !disposed) {
                    source = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                        source = 0;
                        fit();
                        return GLib.SOURCE_REMOVE;
                    });
                }
            };
            body.connect('style-changed', queueFit);
            body.connect('notify::mapped', () => body.mapped && fit());
            body.connect('destroy', () => {
                disposed = true;
                if (source)
                    GLib.source_remove(source);
                source = 0;
            });
            queueFit();
        }

        _destroyDockWidget(screen, actor) {
            const menuIndex = screen.shortcutMenus?.indexOf(actor.shortcutMenu) ?? -1;
            if (menuIndex >= 0)
                screen.shortcutMenus.splice(menuIndex, 1);
            if (actor.get_parent?.() === screen.dock)
                screen.dock.remove_child(actor);
            actor.destroy();
        }

        _addDockWidgetInstances(screen, iconSize, iconPadding) {
            const existing = new Map<string, any>((screen.dock.get_children() as any[])
                .filter(actor => actor.dockWidgetType && actor.widgetInstance)
                .map(actor => [actor.widgetInstance.id, actor]));
            for (const instance of this._instances.instances.get().filter(value => value.enabled && value.target === 'dock')) {
                const layoutKey = `${iconSize}:${iconPadding}:${screen.position}:${instance.dockSize === 1}:` +
                    JSON.stringify(instance.config ?? {});
                let actor = existing.get(instance.id) ?? null;
                existing.delete(instance.id);
                if (actor && actor._dockWidgetLayoutKey !== layoutKey) {
                    this._destroyDockWidget(screen, actor);
                    actor = null;
                }
                if (!actor) {
                    const result = this._factory.create(instance, screen.monitor,
                        {screen, iconSize, iconPadding, square: instance.dockSize === 1});
                    // The JavaScript module of the widget is still loading: the Dock is rebuilt once it is.
                    if (!result)
                        continue;
                    actor = result.actor;
                    if (!screen.dock.get_children().includes(actor))
                        actor = this._wrapDockWidget(screen, instance, actor, iconSize, iconPadding);
                }
                const entry = this._catalog.entry(instance.widget);
                actor.widgetInstance = instance;
                actor._dockWidgetLayoutKey = layoutKey;
                actor.widgetConfig = entry ? widgetConfiguration(entry.manifest.configuration ?? [], instance.config) : {};
                actor.dockWidgetType = instance.widget;
                DockItem.for(actor, screen).setIdentity(`widget-instance:${instance.id}`, 'widget');
                if (actor.dockWidgetPrimary)
                    this._updateDockWidget(actor);
            }
            for (const actor of existing.values())
                this._destroyDockWidget(screen, actor);
        }

        /** A Dock button around the body of a catalog widget, with its detail view and actions in a menu. */
        _wrapDockWidget(screen, instance, body, iconSize, iconPadding) {
            const thickness = iconSize + iconPadding * 2;
            const length = instance.dockSize === 1 ? thickness : Math.round(thickness * 2.5);
            const horizontal = screen.position === 0;
            body.set_size(length - iconPadding * 2, iconSize);
            body.clip_to_allocation = true;
            body.set_pivot_point(0.5, 0.5);
            body.rotation_angle_z = horizontal ? 0 : screen.position === 1 ? 90 : -90;
            const {button: actor} = createDockWidgetFrame(body, {accessibleName: instance.widget,
                width: horizontal ? length : thickness, height: horizontal ? thickness : length});
            body.set_position(horizontal ? iconPadding : (thickness - length + iconPadding * 2) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            this._fitDockContent(body, length - iconPadding * 2, iconSize,
                horizontal ? iconPadding : (thickness - length + iconPadding * 2) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            screen.dock.add_child(actor);
            const entry = this._catalog.entry(instance.widget);
            this._attachTooltip(screen, actor, () => entry?.manifest.name ?? instance.widget, {magnify: false});
            const menu = this._createShortcutMenu(screen, actor, {onOpen: () => {}});
            menu.removeAll();
            if (entry?.manifest.targets.includes('desktop')) {
                const detail = this._factory.create({...instance, target: 'desktop'}, screen.monitor, {panel: true, screen} as any);
                if (detail) {
                    detail.actor.set_width(Math.max(160, Math.min(320, (entry.manifest as any).minimum?.width ?? 240)));
                    const item = new PopupMenu.PopupBaseMenuItem({reactive: false, can_focus: false});
                    item.add_child(detail.actor);
                    menu.addMenuItem(item);
                    menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                }
                menu.addAction('Configurer ce widget', () => this._manager.open('dock', instance.monitor));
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
