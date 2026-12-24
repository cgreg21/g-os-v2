import type Clutter from 'gi://Clutter';
import type Gio from 'gi://Gio';
import {Component, computed, input, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';
import {drawRing} from '../../widget-system/services/chart-drawing.ts';
import {gaugeTone} from '../models/gauge-tone.ts';

export interface GaugeState {
    /** From 0 to 100; null for a disc without a ring. */
    readonly level: number | null;
    readonly icon: string | Gio.Icon;
    /** What runs out turns orange, then red, as it goes down; what fills up, as it goes up. */
    readonly warns: 'low' | 'high' | 'never';
}

/** An icon in a ring that is filled up to a level. */
@Component({selector: 'g-os-menu-gauge', templateUrl: './menu-gauge.gtpl'})
export class MenuGauge {
    readonly state = input.required<GaugeState>();
    readonly size = input(44);
    readonly Math = Math;
    readonly draw = computed(() => drawRing(this.state().level ?? 0));

    tone(): string {
        const {level, warns} = this.state();
        return gaugeTone(level, warns);
    }

    gicon(): Gio.Icon {
        const {icon} = this.state();
        return typeof icon === 'string' ? gioIcon(icon) : icon;
    }
}

/** Mounts a gauge; destroying its actor destroys the view. */
export function createMenuGauge(state: ReadonlySignal<GaugeState>, size = 44): Clutter.Actor {
    return mountShellView(MenuGauge, {state: {kind: 'binding', get: () => state.get()}, size} as Record<string, unknown>).view.node;
}
