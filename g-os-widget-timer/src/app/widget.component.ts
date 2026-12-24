import {
  Component, effect, formatDuration, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  ownRemaining, PRESETS, ringSize, sharedLeft, sharedTotal, timerCompact, timerTitle, timerView, type OwnTimerState, type SharedTimerState, type TimerView,
} from './timer-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface TimerConfig {
  readonly source: string;
  readonly minutes: number;
  readonly notify: boolean;
  readonly [key: string]: string | number | boolean;
}

/** The persistent state of the widget's own timer. */
export interface TimerState extends OwnTimerState {
  readonly [key: string]: unknown;
}

/** The shared timer of g-os, shown by every widget that uses it. */
interface SharedTimer {
  getState(): SharedTimerState;
  subscribe(callback: (state: SharedTimerState) => void): () => void;
  start(minutes: number): void;
  pause(): void;
  resume(): void;
  reset(): void;
}

/** A cell of the desktop grid, in pixels, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const DEFAULT_COLUMNS = 7;
const DEFAULT_ROWS = 6;
/** In a menu, in pixels. */
const PANEL_RING = 96;

/** The ring of progress of g-os. */
interface Ring {
  readonly actor: unknown;
  setValue(value: number, text: string): void;
}

const EMPTY_VIEW: TimerView = {text: '', ring: 0, running: false, finished: false};

@Component({selector: 'g-os-timer-widget', templateUrl: './widget.component.gtpl'})
export default class TimerWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'timer-widget';
  readonly context = input.required<GosWidgetContext<TimerConfig, TimerState>>();
  readonly view = signal<TimerView>(EMPTY_VIEW);
  /** When the timer finishes, if it runs. */
  readonly end = signal(new Date(0));
  readonly presets = PRESETS;
  private readonly ring = signal<Ring | null>(null);
  readonly refs = {
    ring: (host: {add_child(child: unknown): void}) => {
      const ring = (this.context().api as unknown as {progressRing(size: number): Ring}).progressRing(this.ringSize());
      host.add_child(ring.actor);
      this.ring.set(ring);
    },
  };
  private shared: SharedTimer | null = null;
  private duration = 0;

  onInit(): void {
    const {api, config} = this.context();
    this.duration = config.minutes * 60000;
    effect(() => this.ring.get()?.setValue(this.view.get().ring, this.view.get().text));
    if (config.source !== 'independent') {
      this.shared = (api.sharedTimer ?? null) as unknown as SharedTimer | null;
      if (!this.shared) throw new Error('Le minuteur partagé est indisponible');
    }
    if (this.shared) {
      const shared = this.shared;
      const unsubscribe = shared.subscribe(() => this.refresh());
      api.onCleanup(unsubscribe);
    } else {
      api.watchState(() => this.refresh());
      api.every(1000, () => this.refresh());
    }
    this.refresh();
    const {compact, compactFormat, setCalling} = api as unknown as CompactApi;
    effect(() => setCalling?.(this.view.get().running || this.view.get().finished));
    if (compactFormat) effect(() => compact(timerCompact(this.view.get(), this.end.get(), compactFormat, {toggle: () => this.toggle(), reset: () => this.reset()})));
  }

  private ringSize(): number {
    const {instance, raw} = this.context();
    if ((raw as {panel?: boolean}).panel) return PANEL_RING;
    return ringSize((Number(instance.columns) || DEFAULT_COLUMNS) * CELL, (Number(instance.rows) || DEFAULT_ROWS) * CELL);
  }

  playIcon(): string {
    return this.view.get().running ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
  }

  title(): string {
    return timerTitle(this.view.get().running, this.end.get());
  }

  /** Starts or pauses the timer. */
  toggle(): void {
    const {api, config} = this.context();
    if (this.shared) {
      const state = this.shared.getState();
      if (state.running) this.shared.pause();
      else if (state.paused) this.shared.resume();
      else this.shared.start(config.minutes);
      return;
    }
    const state = this.context().state.get();
    const now = api.wallTime();
    const duration = this.total(state);
    const rest = ownRemaining(state, now, duration);
    if (state.running) {
      this.context().state.set({...state, running: false, remaining: rest});
    } else {
      const time = rest > 0 ? rest : duration;
      this.context().state.set({...state, running: true, remaining: time, deadline: now + time, finished: false});
    }
    this.refresh();
  }

  /** Starts again with another duration. */
  start(minutes: number): void {
    if (this.shared) {
      this.shared.start(minutes);
      return;
    }
    const duration = minutes * 60000;
    this.context().state.set({
      ...this.context().state.get(), running: true, remaining: duration, duration, deadline: this.context().api.wallTime() + duration, finished: false,
    });
    this.refresh();
  }

  reset(): void {
    if (this.shared) {
      this.shared.reset();
      return;
    }
    this.context().state.set({...this.context().state.get(), running: false, remaining: this.duration, duration: 0, finished: false});
    this.refresh();
  }

  /** The duration of the widget's own timer, in milliseconds. */
  private total(state: OwnTimerState): number {
    return state.duration || this.duration;
  }

  private show(left: number, total: number, running: boolean, finished: boolean): void {
    this.end.set(new Date(this.context().api.wallTime() + left));
    this.view.set(timerView(left, total, running, finished, formatDuration));
  }

  private refresh(): void {
    const {api, config} = this.context();
    if (this.shared) {
      const state = this.shared.getState();
      this.show(sharedLeft(state, this.duration), sharedTotal(state, this.duration), state.running, state.finished);
      return;
    }
    let state = this.context().state.get();
    const now = api.wallTime();
    if (state.running && ownRemaining(state, now, this.total(state)) === 0) {
      this.context().state.set({...state, running: false, remaining: 0, finished: true});
      if (config.notify) api.notify('Minuteur terminé');
      state = this.context().state.get();
    }
    this.show(ownRemaining(state, now, this.total(state)), this.total(state), Boolean(state.running), Boolean(state.finished));
  }
}
