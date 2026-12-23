/** Formats of the stopwatch, kept apart from GJS so they can be tested with Node. */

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
