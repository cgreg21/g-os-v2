/** Formats of the timer, kept apart from GJS so they can be tested with Node. */

import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

export interface TimerView {
  /** The time shown, or Terminé when finished. */
  readonly text: string;
  /** The ring, from 0 to 100. */
  readonly ring: number;
  readonly running: boolean;
  readonly finished: boolean;
}

/** The persistent state of a timer that belongs to the widget. */
export interface OwnTimerState {
  readonly running?: boolean;
  readonly remaining?: number;
  readonly deadline?: number;
  readonly finished?: boolean;
  /** Chosen with a button, in milliseconds; 0 for the configured one. */
  readonly duration?: number;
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

/** The durations offered as buttons, in minutes. */
export const PRESETS: readonly number[] = [5, 10, 25];

/** The title of the card, with the time of the end while it runs. */
export function timerTitle(running: boolean, end: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return running ? `Minuteur · fin à ${two(end.getHours())}:${two(end.getMinutes())}` : 'Minuteur';
}

/** What the widget shows for a time left and a total, in milliseconds. */
export function timerView(
  left: number, total: number, running: boolean, finished: boolean, format: (milliseconds: number) => string,
): TimerView {
  return {
    text: finished ? 'Terminé' : format(left),
    ring: total > 0 ? left / total * 100 : 0,
    running,
    finished,
  };
}

export interface TimerActions {
  readonly toggle: () => void;
  readonly reset: () => void;
}

/** What g-os shows in the bar and in the Dock. `end` is when the timer finishes. */
export function timerCompact(view: TimerView, end: Date, format: CompactFormat, { toggle, reset }: TimerActions): CompactView {
  const started = view.running || (view.ring > 0 && view.ring < 100);
  const detail = view.running ? timerTitle(true, end).replace(/^.*fin/, 'Fin') : view.finished ? '' : started ? 'En pause' : 'Minuteur';
  const play = view.running ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
  return {
    pictures: format === 'line' ? [] : [{ ring: view.ring, ...(format === 'square' && !view.finished ? { text: view.text } : { icon: 'alarm-symbolic' }) }],
    title: view.text,
    detail: format === 'line' ? '' : detail,
    controls: [
      { icon: play, name: view.running ? 'Mettre en pause' : 'Démarrer', primary: true, run: toggle },
      { icon: 'view-refresh-symbolic', name: 'Réinitialiser', enabled: started || view.finished, run: reset },
    ],
  };
}

/** The size of the ring, in pixels, on a card of this size: between the title and the buttons. */
export function ringSize(width: number, height: number): number {
  return Math.max(72, Math.min(200, width - 30, height - 96));
}
