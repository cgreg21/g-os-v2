import { Component, input, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';

export interface MediaProgressView {
  /** False for a track without a known length. */
  readonly shown: ReadonlySignal<boolean>;
  readonly elapsed: ReadonlySignal<string>;
  readonly total: ReadonlySignal<string>;
  /** The Shell's own slider, embedded as it is. */
  readonly slider: unknown;
}

/** How far the track is: a slider, with the time elapsed and the length under it. */
@Component({ selector: 'g-os-media-progress', templateUrl: './media-progress.gtpl' })
export class MediaProgress {
  readonly progress = input.required<MediaProgressView>();
}

/** Mounts the bar; destroying its actor destroys the view. */
export function createMediaProgressView(progress: MediaProgressView) {
  return mountShellView(MediaProgress, { progress }).view.node;
}
