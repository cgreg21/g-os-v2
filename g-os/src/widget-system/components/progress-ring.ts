import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {drawRing} from '../services/chart-drawing.ts';

/** Circular progress from 0 to 100 % with its percentage in the middle. */
@Component({selector: 'g-os-progress-ring', templateUrl: './progress-ring.gtpl'})
export class ProgressRing {
    readonly size = input(104);
    readonly value = signal(0);
    readonly draw = computed(() => drawRing(this.value.get()));

    round(value: number): number {
        return Math.round(value);
    }

    setValue(next: number): void {
        this.value.set(Math.max(0, Math.min(100, Number(next) || 0)));
    }
}
