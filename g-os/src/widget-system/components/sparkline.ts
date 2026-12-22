import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {drawSparkline} from '../services/chart-drawing.ts';

/** Line chart of the last 32 values (0 to 100), drawn in the chart accent color. */
@Component({selector: 'g-os-sparkline', templateUrl: './sparkline.gtpl'})
export class Sparkline {
    readonly width = input(192);
    readonly height = input(48);
    readonly values = signal<number[]>([]);
    readonly draw = computed(() => drawSparkline(this.values.get()));

    setValues(samples: number[]): void {
        this.values.set(samples.slice(-32));
    }
}
