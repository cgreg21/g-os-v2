import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {drawRing} from '../services/chart-drawing.ts';

/** Circular progress from 0 to 100 % with a text in the middle: its percentage, unless another one is given. */
@Component({selector: 'g-os-progress-ring', templateUrl: './progress-ring.gtpl'})
export class ProgressRing {
    readonly size = input(104);
    readonly value = signal(0);
    readonly text = signal('0 %');
    readonly draw = computed(() => drawRing(this.value.get()));

    setValue(next: number, text?: string): void {
        this.value.set(Math.max(0, Math.min(100, Number(next) || 0)));
        this.text.set(text ?? `${Math.round(this.value.get())} %`);
    }
}
