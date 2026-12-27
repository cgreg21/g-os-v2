import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { LifecycleScope, PositionDragSession, readRecord } from 'gnome-extension-framework/runtime';
import {screenId} from '../../core/services/screens-service.js';
import {placeOnWallpaper} from '../../core/services/wallpaper-layers.js';
import type {SettingsService} from '../../core/services/settings-service.js';
import type {LayoutService} from '../../core/services/layout-service.js';
import type {DesktopWidgetsService} from '../../widget-system/services/desktop-widgets-service.js';
import {createFixedBox, createScrollBox, registerShadowDragSource, createTaskScheduler} from 'gnome-extension-framework/ui';
import {desktopIconGridPosition, desktopIconLayoutKey} from '../models/layout.js';
import {createDesktopIcon} from '../components/desktop-icon.js';
import type {DesktopItem} from './items.js';
import {showSelectedName} from './selected-name.js';
import type {IconButton} from './selection.js';

type Monitor = (typeof Main.layoutManager.monitors)[number];
type Rect = {x: number; y: number; width: number; height: number};
interface View {scroll: St.ScrollView; content: St.Viewport; monitor: Monitor}

export interface IconHandlers {
    click(button: IconButton): void;
    menu(button: IconButton): void;
    backgroundMenu(monitorIndex: number, x: number, y: number): void;
}

/** Background managers of the Shell; each has the desktop actor and its right-click menu. */
export const backgroundManagers = (): any[] => (Main.layoutManager as any)._bgManagers ?? [];

/**
 * The icon buttons, in one scrollable view per monitor above the wallpaper, placed on the widget grid
 * around the desktop widgets. With free alignment, an icon can be dragged in layout editing mode.
 */
export class DesktopIconViews {
    readonly buttons = new Map<string, IconButton>();
    private readonly views = new Map<number, View>();
    /** What puts each selected icon back as it was. */
    private readonly marks = new Map<IconButton, () => void>();
    private readonly tasks = createTaskScheduler();

    constructor(
        private readonly settings: SettingsService,
        private readonly layout: LayoutService,
        private readonly widgets: DesktopWidgetsService,
        private readonly handlers: IconHandlers,
    ) {}

    /** True for the empty part of a view or the wallpaper: where a press starts a selection. */
    isBackground(picked: Clutter.Actor | null): boolean {
        if (!picked || [...this.buttons.values()].some(button => button === picked || button.contains(picked)))
            return false;
        return [...this.views.values()].some(view => picked === view.scroll || picked === view.content) ||
            picked === (Main.layoutManager as any)._backgroundGroup ||
            backgroundManagers().some(manager => picked === manager.backgroundActor || picked === manager.backgroundActor?.get_parent());
    }

    readLayout(): Record<string, {x: number; y: number}> {
        return readRecord(this.settings.string('desktop-icons-layout')) as Record<string, {x: number; y: number}>;
    }

    create(item: DesktopItem, monitor: Monitor, index: number, saved: Record<string, any>): IconButton {
        const iconSize = this.settings.int('desktop-icons-size');
        const gridSize = this.settings.int('widget-grid-size');
        const cell = Math.ceil(Math.max(this.settings.int('desktop-icons-grid-size'), iconSize + 16) / gridSize) * gridSize;
        const key = desktopIconLayoutKey(monitor, item.id);
        const labelPosition = this.settings.int('desktop-icons-label-position');
        const columnSpan = labelPosition !== 2 ? 2 : 1;
        const alignment = this.settings.int('desktop-icons-alignment');
        const area = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
        const position = desktopIconGridPosition(index, area, cell, saved[key], columnSpan, alignment, cell, gridSize);
        const buttonWidth = cell * columnSpan;
        const button = createDesktopIcon({item, iconSize, labelPosition, width: buttonWidth, cell,
            iconShadow: this.settings.bool('desktop-icons-shadow'), labelShadow: this.settings.bool('desktop-icons-label-shadow'),
            onRelayout: () => this.queueLayout()});
        button.set_position(position.x, position.y);
        button.desktopItem = item;
        button.desktopGrid = {monitor, index, cell, columnSpan, alignment, saved: saved[key]};
        button.connect('clicked', (_actor, mouseButton) => {
            if (!mouseButton || mouseButton === Clutter.BUTTON_PRIMARY)
                this.handlers.click(button);
        });
        button.connect('popup-menu', () => this.handlers.menu(button));
        const contextClick = new Clutter.ClickGesture({required_button: Clutter.BUTTON_SECONDARY, recognize_on_press: true} as any);
        contextClick.connect('recognize', () => this.handlers.menu(button));
        button.add_action(contextClick);
        if (alignment === 2)
            this.attachDrag(button, monitor, key, cell, buttonWidth);
        this.view(monitor).content.add_child(button);
        this.queueLayout();
        this.buttons.set(`${monitor.index}:${item.id}`, button);
        return button;
    }

    /** Shows an icon as selected, or not. */
    mark(button: IconButton, selected: boolean): void {
        const unmark = this.marks.get(button);
        if (selected === Boolean(unmark))
            return;
        if (unmark) {
            this.marks.delete(button);
            unmark();
        } else {
            this.marks.set(button, showSelectedName(button, this.settings));
        }
    }

    private view(monitor: Monitor): View {
        const existing = this.views.get(monitor.index);
        if (existing)
            return existing;
        const area = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
        const content = createFixedBox({width: area.width, height: area.height});
        // The scroll view attaches its content once mapped: the icons are measured from then on.
        content.connect('notify::mapped', () => { if (content.mapped) this.queueLayout(); });
        const scroll = createScrollBox(content, {reactive: true});
        const contextClick = new Clutter.ClickGesture({required_button: Clutter.BUTTON_SECONDARY, recognize_on_press: true} as any);
        contextClick.connect('recognize', () => {
            const [x, y] = global.get_pointer();
            const picked = global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, x, y);
            if (picked === scroll || picked === content)
                this.handlers.backgroundMenu(monitor.index, x, y);
        });
        scroll.add_action(contextClick);
        scroll.set_position(area.x, area.y);
        scroll.set_size(area.width, area.height);
        placeOnWallpaper(scroll, monitor.index);
        const view = {scroll, content, monitor};
        this.views.set(monitor.index, view);
        return view;
    }

    /** Places every icon again, after a change of the work area, the label sizes or the desktop widgets. */
    queueLayout(): void {
        this.tasks.idle('layout', () => {
            for (const view of this.views.values())
                this.layoutView(view);
        });
    }

    private layoutView(view: View): void {
        // Off stage, St cannot measure the labels yet (their style is unknown).
        if (!view.content.get_stage())
            return;
        const area = Main.layoutManager.getWorkAreaForMonitor(view.monitor.index);
        view.scroll.set_position(area.x, area.y);
        view.scroll.set_size(area.width, area.height);
        view.content.set_width(area.width);
        const buttons = [...this.buttons.values()].filter(button => button.desktopGrid.monitor.index === view.monitor.index);
        const rowHeight = Math.ceil(Math.max(64, ...buttons.map(button => {
            const [, naturalHeight] = button.get_child()!.get_preferred_height(button.width);
            return Math.max(button.desktopGrid.cell, naturalHeight);
        })));
        const gridSize = this.settings.int('widget-grid-size');
        const height = Math.ceil(rowHeight / gridSize) * gridSize;
        let contentHeight = area.height;
        const occupied = this.obstacles(area);
        for (const button of buttons) {
            const grid = button.desktopGrid;
            const position = desktopIconGridPosition(grid.index, area, grid.cell, grid.saved, grid.columnSpan, grid.alignment,
                height, gridSize, occupied);
            occupied.push({...position, width: button.width, height});
            button.set_height(height);
            button.set_position(position.x, position.y);
            contentHeight = Math.max(contentHeight, position.y + height);
        }
        view.content.set_height(contentHeight);
    }

    /** The desktop widgets on this work area, relative to it: icons are placed around them. */
    private obstacles(area: Rect): Rect[] {
        return this.widgets.actors().map(actor => {
            const [x, y] = actor.get_transformed_position();
            const [width, height] = actor.get_transformed_size();
            return {x: x - area.x, y: y - area.y, width, height};
        }).filter(rect => rect.x < area.width && rect.y < area.height && rect.x + rect.width > 0 && rect.y + rect.height > 0);
    }

    private attachDrag(button: IconButton, monitor: Monitor, key: string, cell: number, buttonWidth: number): void {
        const dnd = this.layout.dnd(screenId(monitor));
        if (!dnd)
            return;
        const lifecycle = new LifecycleScope();
        button.connect('destroy', () => lifecycle.destroy());
        const drag = new PositionDragSession(button as any, () => global.get_pointer() as any, () => {
            const parent = button.get_parent();
            return parent ? {minX: 0, minY: 0, maxX: Math.max(0, parent.width - buttonWidth), maxY: Math.max(0, parent.height - button.height)} : null;
        }, (destination: number[], origin: number[]) => this.drop(button, monitor, key, cell, buttonWidth, destination, origin));
        registerShadowDragSource({
            controller: dnd, actor: button, options: {requiresLayoutEditing: true}, St, Clutter,
            callbacks: {
                onBegin: () => drag.begin(),
                onMotion: (event: unknown) => drag.motion(event as any),
                onCancelled: () => drag.finish(false),
                onEnd: () => drag.finish(true),
                onDestroy: () => drag.finish(false),
            },
            lifecycle,
        } as any);
        lifecycle.add(() => drag.dispose());
    }

    private drop(button: IconButton, monitor: Monitor, key: string, cell: number, buttonWidth: number, destination: number[], origin: number[]): void {
        const parent = button.get_parent();
        if (!parent) {
            button.set_position(origin[0], origin[1]);
            return;
        }
        const occupied = this.obstacles(Main.layoutManager.getWorkAreaForMonitor(monitor.index));
        for (const other of this.buttons.values()) {
            if (other !== button && other.desktopGrid.monitor.index === monitor.index)
                occupied.push({x: other.x, y: other.y, width: other.width, height: other.height});
        }
        const {x, y} = desktopIconGridPosition(0, {width: parent.width, height: parent.height}, cell,
            {x: destination[0], y: destination[1]}, buttonWidth / cell, 2, button.height, this.settings.int('widget-grid-size'), occupied);
        const layout = this.readLayout();
        layout[key] = {x, y};
        button.desktopGrid.saved = {x, y};
        this.settings.setString('desktop-icons-layout', JSON.stringify(layout));
        button.set_position(x, y);
        this.queueLayout();
    }

    clear(): void {
        this.tasks.cancelAll();
        for (const button of this.buttons.values())
            button.destroy();
        this.buttons.clear();
        this.marks.clear();
        for (const view of this.views.values())
            view.scroll.destroy();
        this.views.clear();
    }

    destroy(): void {
        this.clear();
        this.tasks.destroy();
    }
}
