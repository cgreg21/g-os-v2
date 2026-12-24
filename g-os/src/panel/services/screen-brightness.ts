import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import {ResourceScope, signal} from 'gnome-extension-framework/runtime';
import type {ScreenBrightnessEntry} from '../components/screen-brightness-list.ts';

/** The brightness of one screen, or of all of them, as GNOME keeps it. */
export interface BrightnessScale {
    readonly name: string;
    value: number;
    connect(signal: string, callback: () => void): number;
    disconnect(id: number): void;
}

/** The brightness of each screen, when there are several to set. */
export class ScreenBrightness {
    readonly entries = signal<readonly ScreenBrightnessEntry[]>([]);
    private scope = new ResourceScope();
    /** GNOME makes the scales again when the screens change: so are the lines. */
    private made = 0;

    show(scales: readonly BrightnessScale[]): void {
        this.stop();
        this.entries.set(scales.length > 1 ? scales.map(scale => this.follow(scale)) : []);
    }

    stop(): void {
        this.scope.dispose();
        this.scope = new ResourceScope();
    }

    private follow(scale: BrightnessScale): ScreenBrightnessEntry {
        const slider = new Slider.Slider(0);
        slider.accessible_name = `Luminosité : ${scale.name}`;
        const percentage = signal('');
        let syncing = false;
        const refresh = () => {
            syncing = true;
            slider.value = scale.value;
            syncing = false;
            percentage.set(`${Math.round(scale.value * 100)} %`);
        };
        refresh();
        this.scope.connect(scale, 'notify::value', refresh);
        // Destroyed with its line, and this connection with it. The signal is missing from the types.
        (slider as {connect(name: string, callback: () => void): number}).connect('notify::value', () => {
            if (!syncing)
                scale.value = slider.value;
        });
        return {key: ++this.made, name: scale.name, slider, percentage};
    }
}
