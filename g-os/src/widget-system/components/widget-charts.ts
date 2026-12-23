import type St from 'gi://St';
import {mountShellView} from 'gnome-extension-framework/ui';
import {Sparkline} from './sparkline.ts';
import {ProgressRing} from './progress-ring.ts';

export function sparkline(width = 192, height = 48) {
    const view = mountShellView(Sparkline, {width, height});
    const actor = view.view.node as St.DrawingArea;
    return {actor, setValues: (samples: number[]) => view.instance.setValues(samples)};
}

export function progressRing(size = 104) {
    const view = mountShellView(ProgressRing, {size});
    const actor = view.view.node as St.Widget;
    return {actor, label: view.refs<{label: St.Label}>().label, setValue: (next: number, text?: string) => view.instance.setValue(next, text)};
}
