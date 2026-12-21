import {
  Component, formatDuration, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {ProgressRingComponent} from './progress-ring.component.ts';
import {
  ownRemaining, sharedLeft, sharedTotal, timerView, type OwnTimerState, type SharedTimerState, type TimerView,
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

const EMPTY_VIEW: TimerView = {text: '', ring: 0, ringLabel: '', running: false, finished: false};

@Component({
  selector: 'g-os-timer-widget',
  templateUrl: './widget.component.gtpl',
  imports: [ProgressRingComponent],
})
export default class TimerWidgetComponent {
  readonly context = input.required<GosWidgetContext<TimerConfig, TimerState>>();
  readonly view = signal<TimerView>(EMPTY_VIEW);
  private shared: SharedTimer | null = null;
  private duration = 0;

  onInit(): void {
    const {api, config} = this.context();
    this.duration = config.minutes * 60000;
    if (config.source !== 'independent') {
      this.shared = (api.sharedTimer ?? null) as unknown as SharedTimer | null;
      if (!this.shared) throw new Error('Le minuteur partage est indisponible');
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
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isDock(): boolean {
    return this.context().target === 'dock';
  }

  isSquareDock(): boolean {
    return this.isDock() && this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  playIcon(): string {
    return this.view.get().running ? 'media-playback-pause' : 'media-playback-start';
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card timer-widget`;
  }

  valueClass(): string {
    return this.isTopbar() ? 'g-os-timer-topbar' : 'g-os-utility-value';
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
    const rest = ownRemaining(state, now, this.duration);
    if (state.running) {
      this.context().state.set({...state, running: false, remaining: rest});
    } else {
      const time = rest > 0 ? rest : this.duration;
      this.context().state.set({...state, running: true, remaining: time, deadline: now + time, finished: false});
    }
    this.refresh();
  }

  reset(): void {
    if (this.shared) {
      this.shared.reset();
      return;
    }
    this.context().state.set({...this.context().state.get(), running: false, remaining: this.duration, finished: false});
    this.refresh();
  }

  private refresh(): void {
    const {api, config} = this.context();
    if (this.shared) {
      const state = this.shared.getState();
      this.view.set(timerView(
        sharedLeft(state, this.duration), sharedTotal(state, this.duration), state.running, state.finished, formatDuration,
      ));
      return;
    }
    let state = this.context().state.get();
    const now = api.wallTime();
    if (state.running && ownRemaining(state, now, this.duration) === 0) {
      this.context().state.set({...state, running: false, remaining: 0, finished: true});
      if (config.notify) api.notify('Minuteur termine');
      state = this.context().state.get();
    }
    this.view.set(timerView(
      ownRemaining(state, now, this.duration), this.duration, Boolean(state.running), Boolean(state.finished), formatDuration,
    ));
  }
}
