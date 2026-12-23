import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import { signal } from 'gnome-extension-framework/runtime';
import { every } from '../../common/services/every.ts';
import { createMediaProgressView } from '../components/media-progress.ts';
import { trackTime } from '../models/track-time.ts';
import type { MediaState } from './media-service.ts';

interface Player {
  state(): MediaState;
  /** In seconds; null when the player does not tell. */
  position(): Promise<number | null>;
  seek(seconds: number): void;
  subscribe(callback: () => void): () => void;
}

/**
 * The bar that shows how far the track is, and moves it when the player accepts it. A player never announces its
 * position: it is asked each second, until the scope is disposed.
 */
export function createMediaProgress(player: Player, scope: { add(cleanup: () => void): void }) {
  const slider = new Slider.Slider(0);
  slider.accessible_name = 'Position dans la piste';
  const [shown, elapsed, total] = [signal(false), signal(''), signal('')];
  let length = 0;
  let syncing = false;
  /** While the pointer holds the slider, the track does not move it. */
  let held = false;
  let disposed = false;
  scope.add(() => { disposed = true; });

  const refresh = async () => {
    const state = player.state();
    const position = state.length > 0 ? await player.position() : null;
    if (disposed) return;
    shown.set(position !== null);
    if (position === null || held) return;
    length = state.length;
    syncing = true;
    slider.value = Math.min(1, position / length);
    syncing = false;
    slider.reactive = slider.can_focus = state.canSeek;
    elapsed.set(trackTime(Math.min(position, length)));
    total.set(trackTime(length));
  };
  const seek = () => player.seek(slider.value * length);
  // Destroyed with the bar, and these connections with it. Its own signals are missing from the types.
  const signals = slider as { connect(name: string, callback: () => void): number };
  signals.connect('drag-begin', () => { held = true; });
  signals.connect('drag-end', () => {
    held = false;
    seek();
  });
  signals.connect('notify::value', () => {
    if (syncing) return;
    elapsed.set(trackTime(slider.value * length));
    if (!held) seek();
  });
  scope.add(player.subscribe(() => { void refresh(); }));
  every(1, () => { void refresh(); }, scope);
  void refresh();
  return createMediaProgressView({ shown, elapsed, total, slider });
}
