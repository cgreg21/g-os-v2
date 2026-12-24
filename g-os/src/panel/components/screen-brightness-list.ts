import {Component, input, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

export interface ScreenBrightnessEntry {
    readonly key: number;
    readonly name: string;
    /** The Shell's own slider, embedded as it is. */
    readonly slider: unknown;
    readonly percentage: ReadonlySignal<string>;
}

/** One line for each screen: its name and its brightness. */
@Component({selector: 'g-os-screen-brightness-list', templateUrl: './screen-brightness-list.gtpl'})
export class ScreenBrightnessList {
    readonly owner = input.required<{readonly entries: ReadonlySignal<readonly ScreenBrightnessEntry[]>}>();
}

/** Mounts the list; destroying its actor destroys the view. */
export function createScreenBrightnessList(owner: {readonly entries: ReadonlySignal<readonly ScreenBrightnessEntry[]>}) {
    return mountShellView(ScreenBrightnessList, {owner}).view.node;
}
