/** Formats of the timer, kept apart from GJS so they can be tested with Node. */

export interface TimerView {
  /** The time shown, or Termine when finished. */
  readonly text: string;
  /** The ring, from 0 to 100. */
  readonly ring: number;
  /** The label of the ring. */
  readonly ringLabel: string;
  readonly running: boolean;
  readonly finished: boolean;
}

/** The persistent state of a timer that belongs to the widget. */
export interface OwnTimerState {
  readonly running?: boolean;
  readonly remaining?: number;
  readonly deadline?: number;
  readonly finished?: boolean;
}

/** The state of the shared timer, as g-os gives it. */
export interface SharedTimerState {
  readonly running: boolean;
  readonly paused: boolean;
  readonly finished: boolean;
  readonly seconds: number;
  readonly durationSeconds: number;
}

/** Time left of the widget's own timer, in milliseconds. */
export function ownRemaining(state: OwnTimerState, now: number, duration: number): number {
  return state.running ? Math.max(0, (state.deadline ?? now) - now) : state.remaining ?? duration;
}

/** Time left of the shared timer, in milliseconds: the full duration when it has not started. */
export function sharedLeft(state: SharedTimerState, duration: number): number {
  return state.running || state.paused || state.finished ? state.seconds * 1000 : duration;
}

/** Full duration of the shared timer, in milliseconds. */
export function sharedTotal(state: SharedTimerState, duration: number): number {
  return state.durationSeconds > 0 ? state.durationSeconds * 1000 : duration;
}

/** What the widget shows for a time left and a total, in milliseconds. */
export function timerView(
  left: number, total: number, running: boolean, finished: boolean, format: (milliseconds: number) => string,
): TimerView {
  return {
    text: finished ? 'Termine' : format(left),
    ring: total > 0 ? left / total * 100 : 0,
    ringLabel: finished ? 'Fin' : format(left),
    running,
    finished,
  };
}
