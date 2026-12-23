import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import GnomeDesktop from 'gi://GnomeDesktop';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {DockItem} from '../models/dock-item.ts';
import {createDockWidgetContent, createDockWidgetFrame} from '../components/dock-widget-frame.ts';

/**
 * Built-in Dock views (clock, date) that widgets ask for with api.createDockBuiltin. The widgets of the
 * catalog placed in the Dock are in dock-widget-instances.ts.
 */
export function withDockBuiltinWidgets(Base) {
    return class extends Base {
        _addDockWidget(screen, type, iconSize, iconPadding, instance: any = null) {
            if (type === 'clock' && !this._dockWallClock) {
                this._dockWallClock = new GnomeDesktop.WallClock({time_only: true});
                this._dockClockSettings = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
                this._connect(this._dockWallClock, 'notify::clock', () => this._updateDockWidgets());
                this._scope.add(() => this._dockWallClock?.run_dispose());
            }
            const square = instance ? instance.dockSize === 1
                : this._settings.get_value('dock-widget-sizes').deep_unpack()[type] === 1;
            const thickness = iconSize + iconPadding * 2;
            const length = square ? thickness : Math.round(thickness * 2.5);
            const contentLength = length - iconPadding * 2;
            const horizontal = screen.position === 0;
            const {content, primary, secondary} = createDockWidgetContent({width: contentLength, height: iconSize,
                styleClass: `g-os-dock-widget-content g-os-dock-widget-${type}${iconSize < 32 ? ' g-os-dock-widget-compact' : ''}${square ? ' g-os-dock-widget-square' : ''}`});
            content.set_pivot_point(0.5, 0.5);
            content.rotation_angle_z = horizontal || square ? 0 : screen.position === 1 ? 90 : -90;
            const {button, viewport} = createDockWidgetFrame(content, {
                accessibleName: type === 'clock' ? 'Horloge' : 'Date',
                width: horizontal ? length : thickness, height: horizontal ? thickness : length});
            content.set_position(horizontal ? iconPadding : (thickness - contentLength) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            this._fitDockContent(content, contentLength, iconSize,
                horizontal ? iconPadding : (thickness - contentLength) / 2,
                horizontal ? iconPadding : (length - iconSize) / 2);
            DockItem.for(button, screen).setIdentity(`widget:${type}`, 'widget')
                .configureActions({
                    Clutter,
                    onClick: () => Main.panel.statusArea?.dateMenu?.menu?.toggle(),
                    onScroll: () => false,
                });
            button.dockWidgetType = type;
            button.dockWidgetSquare = square;
            button.dockWidgetPrimary = primary;
            button.dockWidgetSecondary = secondary;
            button._delegate = {getDragActorSource: () => viewport};
            this._attachTooltip(screen, button, () => button.accessible_name, {magnify: true});
            this._createShortcutMenu(screen, button, {onOpen: menu => {
                menu.removeAll();
                for (const [size, title] of [[1, '1×1'], [0, 'Large']]) {
                    const item = menu.addAction(title, () => {
                        if (!this._settings.is_writable('dock-widget-sizes'))
                            return;
                        const sizes = this._settings.get_value('dock-widget-sizes').deep_unpack();
                        sizes[type] = size;
                        menu.close();
                        if (instance)
                            this._instances.update(instance.id, {dockSize: size});
                        else
                            this._settings.set_value('dock-widget-sizes', new GLib.Variant('a{si}', sizes));
                    });
                    item.setOrnament((square ? 1 : 0) === size ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                    item.setSensitive(this._settings.is_writable('dock-widget-sizes'));
                }
                const remove = menu.addAction('Retirer ce widget', () => {
                    menu.close();
                    if (instance)
                        this._instances.remove(instance.id);
                });
                const writableKey = 'widget-instances';
                remove.setSensitive(Boolean(instance) && this._settings.is_writable(writableKey));
            }});
            screen.dock.add_child(button);
            this._updateDockWidget(button);
            return button;
        }

        _updateDockWidget(button) {
            // The clock and the calendar of the catalog have the same types, but draw themselves.
            if (!button.dockWidgetPrimary || !['clock', 'calendar'].includes(button.dockWidgetType))
                return;
            const date = GLib.DateTime.new_now_local();
            if (button.dockWidgetType === 'clock') {
                button.dockWidgetPrimary.text = button.dockWidgetSquare
                    ? date.format(this._dockClockSettings.get_string('clock-format') === '12h' ? '%I' : '%H')
                    : this._dockWallClock.clock;
                button.dockWidgetSecondary.text = date.format(button.dockWidgetSquare ? '%M' : '%a %d %b');
                button.accessible_name = `Horloge ${this._dockWallClock.clock}`;
                if (!button.dockWidgetSquare && button.widgetConfig?.format && button.widgetConfig.format !== 'Systeme')
                    button.dockWidgetPrimary.text = date.format(button.widgetConfig.format === '12 h' ? '%I:%M %p' : '%H:%M');
                button.dockWidgetSecondary.visible = button.dockWidgetSquare || button.widgetConfig?.['show-date'] !== false;
            } else {
                button.dockWidgetPrimary.text = date.format(button.dockWidgetSquare ? '%d' : '%d %b');
                button.dockWidgetSecondary.text = date.format(button.dockWidgetSquare ? '%b' : '%A');
                button.accessible_name = date.format('%A %d %B');
                button.dockWidgetSecondary.visible = button.dockWidgetSquare || button.widgetConfig?.['show-weekday'] !== false;
            }
        }

        _updateDockWidgets() {
            for (const screen of this._screens ?? []) {
                for (const button of screen.dock?.get_children() ?? []) {
                    if (button.dockWidgetType)
                        this._updateDockWidget(button);
                }
            }
        }
    };
}
