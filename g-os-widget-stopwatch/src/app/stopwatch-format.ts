/** Formats of the stopwatch, kept apart from GJS so they can be tested with Node. */

import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

/** The persistent state of the stopwatch. */
export interface StopwatchState {
  readonly elapsed?: number;
  readonly running?: boolean;
  readonly startedAt?: number;
  readonly laps?: readonly number[];
  readonly lapCount?: number;
  readonly [key: string]: unknown;
}

/** A lap shown in the widget. */
export interface LapRow {
  readonly key: number;
  readonly name: string;
  /** The time of this lap alone. */
  readonly time: string;
  /** The time of the stopwatch at its end. */
  readonly total: string;
}

/** The laps kept in the state, and the ones shown: the time of a lap needs the one before it. */
export const KEPT_LAPS = 5;
export const SHOWN_LAPS = 3;

/** Elapsed time in milliseconds: the saved time, plus the time since the last start while running. */
export function stopwatchElapsed(state: StopwatchState, now: number): number {
  return (state.elapsed || 0) + (state.running ? now - (state.startedAt ?? now) : 0);
}

/** The ring turns once a minute, from 0 to 100. */
export function stopwatchRingValue(milliseconds: number): number {
  return (milliseconds % 60000) / 600;
}

/** The last laps, the newest first, numbered from the count of all laps. */
export function lapRows(laps: readonly number[], lapCount: number | undefined, format: (milliseconds: number) => string): LapRow[] {
  const visible = laps.slice(-SHOWN_LAPS);
  const first = (lapCount ?? laps.length) - visible.length + 1;
  return visible.map((end, index) => ({
    key: first + index, name: `Tour ${first + index}`, time: format(end - (laps[laps.length - visible.length + index - 1] ?? 0)), total: format(end),
  })).reverse();
}

/** The laps after a new one is recorded. */
export function withLap(state: StopwatchState, elapsed: number): Pick<StopwatchState, 'laps' | 'lapCount'> {
  return {
    laps: [...(state.laps ?? []), elapsed].slice(-KEPT_LAPS),
    lapCount: (state.lapCount ?? state.laps?.length ?? 0) + 1,
  };
}

export interface StopwatchActions {
  readonly toggle: () => void;
  readonly lap: () => void;
  readonly reset: () => void;
}

/** What g-os shows in the bar and in the Dock. */
export function stopwatchCompact(
  state: StopwatchState, time: number, text: string, format: CompactFormat, { toggle, lap, reset }: StopwatchActions,
): CompactView {
  const running = Boolean(state.running);
  const laps = state.lapCount ?? state.laps?.length ?? 0;
  const ring = stopwatchRingValue(time);
  return {
    pictures: format === 'line' ? [] : [{ ring, ...(format === 'square' ? { text } : { icon: 'preferences-system-time-symbolic' }) }],
    title: text,
    detail: laps > 0 ? `Tour ${laps + 1}` : format === 'line' ? '' : time > 0 && !running ? 'En pause' : 'Chronomètre',
    controls: [
      { icon: running ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic', name: running ? 'Mettre en pause' : 'Démarrer', primary: true, run: toggle },
      { icon: 'list-add-symbolic', name: 'Enregistrer un tour', enabled: running, run: lap },
      { icon: 'view-refresh-symbolic', name: 'Réinitialiser', enabled: time > 0, run: reset },
    ],
  };
}

/** The size of the ring, in pixels, on a card of this size: between the title and the buttons, with room for the laps. */
export function ringSize(width: number, height: number): number {
  return Math.max(72, Math.min(200, width - 30, height - 140));
}
