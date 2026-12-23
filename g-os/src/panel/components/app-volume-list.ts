import {Component, input, type ReadonlySignal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

export interface AppVolumeEntry {
    readonly key: string;
    readonly name: string;
    readonly icon: unknown;
    /** The Shell's own slider, embedded as it is. */
    readonly slider: unknown;
    readonly muted: ReadonlySignal<boolean>;
    readonly percentage: ReadonlySignal<string>;
    toggleMute(): void;
}

/** One line for each application that plays sound: its icon, which mutes it, its name and its volume. */
@Component({selector: 'g-os-app-volume-list', templateUrl: './app-volume-list.gtpl'})
export class AppVolumeList {
    readonly owner = input.required<{readonly entries: ReadonlySignal<readonly AppVolumeEntry[]>}>();
}

/** Mounts the list; destroying its actor destroys the view. */
export function createAppVolumeList(owner: {readonly entries: ReadonlySignal<readonly AppVolumeEntry[]>}) {
    const view = mountShellView(AppVolumeList, {owner});
    return view.view.node;
}
