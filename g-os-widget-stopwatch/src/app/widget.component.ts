import {
  Component, formatDuration, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {
  lapRows, stopwatchElapsed, stopwatchRingValue, withLap, type LapRow, type StopwatchState,
} from './stopwatch-format.ts';

/** The stopwatch has no configuration. */
export interface StopwatchConfig {
  readonly [key: string]: string | number | boolean;
}

@Component({selector: 'g-os-stopwatch-widget', templateUrl: './widget.component.gtpl'})
export default class StopwatchWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'stopwatch-widget';
  readonly context = input.required<GosWidgetContext<StopwatchConfig, StopwatchState>>();
  /** The current time, refreshed every second while the widget is shown. */
  readonly now = signal(0);

  onInit(): void {
    const {api} = this.context();
    this.now.set(api.wallTime());
    api.watchState(() => this.tick());
    api.every(1000, () => this.tick());
  }

  time(): number {
    return stopwatchElapsed(this.context().state.get(), this.now.get());
  }

  timeText(): string {
    return formatDuration(this.time());
  }

  ringValue(): number {
    return stopwatchRingValue(this.time());
  }

  playIcon(): string {
    return this.context().state.get().running ? 'media-playback-pause' : 'media-playback-start';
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
