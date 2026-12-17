import {COLLAPSIBLE_PANEL_INDICATORS} from './panel-indicator-registry.ts';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

export const PANEL_COLLAPSE_ITEMS = COLLAPSIBLE_PANEL_INDICATORS;

export function isCollapsiblePanelItem(id: string): boolean {
    return PANEL_COLLAPSE_ITEMS.some(item => item.id === id) || /^(?:tray|background)-[A-Za-z0-9._-]+$/.test(id);
}

/**
 * Hide layout slots, never the source indicators: their visibility still belongs
 * to GNOME and the activity services, including while a slot is collapsed.
 */
export class PanelCollapse {
    private readonly slots = new Map<string, {actor: any; slot: any; cleanup: ResourceScope}>();
    private selected = new Set<string>();
    private collapsed = true;

    constructor(private readonly createSlot: () => any,
        private readonly onHidden: (id: string, slot: any, actor: any) => void = () => {}) {}

    slot(id: string, actor: any): any {
        let entry: any = this.slots.get(id);
        if (entry?.actor !== actor) {
            this.remove(id);
            const slot = this.createSlot();
            entry = {actor, slot, cleanup: new ResourceScope()};
            this.slots.set(id, entry);
            entry.cleanup.add(disconnect(actor, actor.connect('notify::visible', () => this.update(id))));
            entry.cleanup.add(disconnect(actor, actor.connect('destroy', () => this.remove(id))));
        }
        if (actor.get_parent() !== entry.slot) {
            actor.get_parent()?.remove_child(actor);
            entry.slot.set_child(actor);
        }
        this.update(id);
        return entry.slot;
    }

    configure(ids: readonly string[], collapsed: boolean, actors: ReadonlyMap<string, any>): void {
        this.selected = new Set(ids.filter(isCollapsiblePanelItem));
        this.collapsed = collapsed;
        for (const [id, entry] of this.slots) {
            if (actors.get(id) !== entry.actor)
                this.remove(id);
            else
                this.update(id);
        }
    }

    private update(id: string): void {
        const entry = this.slots.get(id);
        if (!entry || entry.slot._panelCollapseDragging)
            return;
        const visible = entry.actor.visible && !(this.collapsed && this.selected.has(id));
        if (entry.slot.visible && !visible)
            this.onHidden(id, entry.slot, entry.actor);
        entry.slot.visible = visible;
    }

    private remove(id: string): void {
        const entry = this.slots.get(id);
        if (!entry)
            return;
        this.slots.delete(id);
        entry.cleanup.dispose();
        if (entry.actor.get_parent() === entry.slot)
            entry.slot.set_child(null);
        entry.slot.destroy();
    }

    destroy(): void {
        // The panel owns the slots; its teardown restores native GNOME actors first.
        for (const entry of this.slots.values())
            entry.cleanup.dispose();
        this.slots.clear();
    }
}
