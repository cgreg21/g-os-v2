import {
  Component, effect, formatDuration, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  lapRows, ringSize, stopwatchCompact, stopwatchElapsed, stopwatchRingValue, withLap, type LapRow, type StopwatchState,
} from './stopwatch-format.ts';

/** The stopwatch has no configuration. */
export interface StopwatchConfig {
  readonly [key: string]: string | number | boolean;
}

/** A cell of the desktop grid, in pixels, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const DEFAULT_COLUMNS = 7;
const DEFAULT_ROWS = 7;
/** In a menu, in pixels. */
const PANEL_RING = 96;

/** The ring of progress of g-os. */
interface Ring {
  readonly actor: unknown;
  setValue(value: number, text: string): void;
}

@Component({selector: 'g-os-stopwatch-widget', templateUrl: './widget.component.gtpl'})
export default class StopwatchWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'stopwatch-widget';
  readonly context = input.required<GosWidgetContext<StopwatchConfig, StopwatchState>>();
  /** The current time, refreshed every second while the widget is shown. */
  readonly now = signal(0);
  private readonly ring = signal<Ring | null>(null);
  readonly refs = {
    ring: (host: {add_child(child: unknown): void}) => {
      const ring = (this.context().api as unknown as {progressRing(size: number): Ring}).progressRing(this.ringSize());
      host.add_child(ring.actor);
      this.ring.set(ring);
    },
  };

  onInit(): void {
    const {api} = this.context();
    this.now.set(api.wallTime());
    effect(() => this.ring.get()?.setValue(stopwatchRingValue(this.time()), this.timeText()));
    api.watchState(() => this.tick());
    api.every(1000, () => this.tick());
    const actions = {toggle: () => this.toggle(), lap: () => this.lap(), reset: () => this.reset()};
    const {compact, compactFormat, setCalling} = api as unknown as CompactApi;
    effect(() => setCalling?.(this.running()));
    if (compactFormat) effect(() => compact(stopwatchCompact(this.context().state.get(), this.time(), this.timeText(), compactFormat, actions)));
  }

  private ringSize(): number {
    const {instance, raw} = this.context();
    if ((raw as {panel?: boolean}).panel) return PANEL_RING;
    return ringSize((Number(instance.columns) || DEFAULT_COLUMNS) * CELL, (Number(instance.rows) || DEFAULT_ROWS) * CELL);
  }

  time(): number {
    return stopwatchElapsed(this.context().state.get(), this.now.get());
  }

  timeText(): string {
    return formatDuration(this.time());
  }

  running(): boolean {
    return Boolean(this.context().state.get().running);
  }

  playIcon(): string {
    return this.running() ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
  }

  laps(): LapRow[] {
    const state = this.context().state.get();
    return lapRows(state.laps ?? [], state.lapCount, formatDuration);
  }

  toggle(): void {
    const state = this.context().state.get();
    const now = this.context().api.wallTime();
    this.context().state.set({...state, elapsed: stopwatchElapsed(state, now), running: !state.running, startedAt: now});
    this.now.set(now);
  }

  lap(): void {
    const state = this.context().state.get();
    const now = this.context().api.wallTime();
    this.context().state.set({...state, ...withLap(state, stopwatchElapsed(state, now))});
    this.now.set(now);
  }

  reset(): void {
    this.context().state.set({...this.context().state.get(), elapsed: 0, running: false, laps: [], lapCount: 0});
  }

  private tick(): void {
    this.now.set(this.context().api.wallTime());
  }
}
