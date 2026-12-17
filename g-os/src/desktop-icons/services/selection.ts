import type St from 'gi://St';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type {ResourceScope} from 'gnome-extension-framework/runtime';
import type {DesktopItem} from './items.ts';
import {createSelectionBand} from '../components/selection-band.ts';

export type IconButton = St.Button & {desktopItem: DesktopItem; desktopGrid: Record<string, any>};

interface RubberBand {
    x: number;
    y: number;
    actor: St.Widget;
    selection: Set<string>;
}

/**
 * The selected desktop icons: a click selects (Ctrl adds), a double click opens, and a drag on the empty
 * desktop draws a selection rectangle.
 */
export class DesktopSelection {
    private ids = new Set<string>();
    private lastClick: {id: string; time: number} | null = null;
    private band: RubberBand | null = null;

    constructor(
        private readonly buttons: () => Iterable<IconButton>,
        private readonly open: (item: DesktopItem) => void,
    ) {}

    has(id: string): boolean {
        return this.ids.has(id);
    }

    set(ids: Iterable<string>): void {
        this.ids = new Set(ids);
        for (const button of this.buttons()) {
            if (this.ids.has(button.desktopItem.id))
                button.add_style_pseudo_class('selected');
            else
                button.remove_style_pseudo_class('selected');
        }
    }

    selectAll(): void {
        this.set([...this.buttons()].map(button => button.desktopItem.id));
    }

    /** The selected items, once each (an icon is shown on every monitor). */
    items(): DesktopItem[] {
        const items = new Map<string, DesktopItem>();
        for (const button of this.buttons()) {
            if (this.ids.has(button.desktopItem.id))
                items.set(button.desktopItem.id, button.desktopItem);
        }
        return [...items.values()];
    }

    click(button: IconButton): void {
        const item = button.desktopItem;
        const control = Boolean(global.get_pointer()[2] & Clutter.ModifierType.CONTROL_MASK);
        const selected = new Set(control ? this.ids : []);
        if (control && selected.has(item.id))
            selected.delete(item.id);
        else
            selected.add(item.id);
        this.set(selected);
        const now = GLib.get_monotonic_time() / 1000;
        const delay = (global.stage as any).get_context().get_settings().double_click_time;
        if (!control && this.lastClick?.id === item.id && now - this.lastClick.time <= delay) {
            this.lastClick = null;
            this.open(item);
        } else {
            this.lastClick = control ? null : {id: item.id, time: now};
        }
    }

    /**
     * Watches presses on the stage: one on the empty desktop (`isBackground`) clears the selection, or keeps it
     * with Ctrl, and starts the selection rectangle.
     */
    track(isBackground: (picked: Clutter.Actor | null) => boolean, onBackgroundPress: () => void, scope: ResourceScope): void {
        const id = global.stage.connect('captured-event', (_stage, event: Clutter.Event) => this.capture(event, isBackground, onBackgroundPress));
        scope.add(() => {
            global.stage.disconnect(id);
            this.band?.actor.destroy();
            this.band = null;
        });
    }

    private capture(event: Clutter.Event, isBackground: (picked: Clutter.Actor | null) => boolean, onBackgroundPress: () => void): boolean {
        const type = event.type();
        const [x, y] = event.get_coords();
        if (this.band && (type === Clutter.EventType.MOTION || type === Clutter.EventType.BUTTON_RELEASE)) {
            this.drawBand(this.band, x, y);
            if (type === Clutter.EventType.BUTTON_RELEASE) {
                this.band.actor.destroy();
                this.band = null;
            }
            return Clutter.EVENT_STOP;
        }
        if (type !== Clutter.EventType.BUTTON_PRESS || event.get_button() !== Clutter.BUTTON_PRIMARY ||
            Main.overview.visible || (Main.sessionMode as any).isLocked)
            return Clutter.EVENT_PROPAGATE;
        if (!isBackground(global.stage.get_actor_at_pos(Clutter.PickMode.REACTIVE, x, y)))
            return Clutter.EVENT_PROPAGATE;
        onBackgroundPress();
        const selection = event.get_state() & Clutter.ModifierType.CONTROL_MASK ? new Set(this.ids) : new Set<string>();
        this.set(selection);
        this.lastClick = null;
        const actor = createSelectionBand(x, y);
        Main.uiGroup.add_child(actor);
        this.band = {x, y, actor, selection};
        return Clutter.EVENT_STOP;
    }

    private drawBand(band: RubberBand, x: number, y: number): void {
        const left = Math.min(band.x, x);
        const top = Math.min(band.y, y);
        const width = Math.abs(x - band.x);
        const height = Math.abs(y - band.y);
        band.actor.set_position(left, top);
        band.actor.set_size(width, height);
        const selected = new Set(band.selection);
        for (const button of this.buttons()) {
            const [buttonX, buttonY] = button.get_transformed_position();
            const [buttonWidth, buttonHeight] = button.get_transformed_size();
            if (buttonX < left + width && buttonX + buttonWidth > left && buttonY < top + height && buttonY + buttonHeight > top)
                selected.add(button.desktopItem.id);
        }
        this.set(selected);
    }
}
