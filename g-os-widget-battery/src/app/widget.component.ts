import Gio from 'gi://Gio';
import {
  Component, effect, createUPowerDisplayDeviceProxy, fitOnResize, input, readUPowerBatteryInfo, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  batteryCompact, isLow, levelColor, remainingText, stateLabel, textStyle, type BatteryConfig, type BatteryState,
} from './battery-format.ts';

/** The UPower proxy: its cached properties are updated by UPower, which emits `g-properties-changed`. */
type DisplayDevice = Parameters<typeof readUPowerBatteryInfo>[0];

@Component({ selector: 'g-os-battery-widget', templateUrl: './widget.component.gtpl' })
export default class BatteryWidgetComponent {
  readonly context = input.required<GosWidgetContext<BatteryConfig>>();
  readonly level = signal('');
  readonly levelTint = signal('');
  readonly state = signal('');
  readonly remaining = signal('');
  private readonly reading = signal<{ percentage: number | null; state: BatteryState }>({ percentage: null, state: 'unknown' });
  /** Factor applied to the configured font sizes, so the text follows the widget size. */
  readonly scale = signal(1);
  private shrinkToFit: (() => void) | null = null;
  private device: DisplayDevice | null = null;
  private destroyed = false;

  onInit(): void {
    const { api } = this.context();
    api.onCleanup(() => { this.destroyed = true; });
    this.level.set('…');
    const { compact, compactFormat, setEmpty, setCalling } = api as unknown as CompactApi;
    effect(() => setEmpty(this.reading.get().percentage === null));
    effect(() => setCalling?.(isLow(this.reading.get().percentage, this.reading.get().state)));
    if (compactFormat) effect(() => compact(batteryCompact(this.level.get(), this.reading.get().percentage, this.reading.get().state,
      this.context().config['show-time'] ? this.remaining.get() : '', this.levelTint.get() || this.context().config.color)));
    createUPowerDisplayDeviceProxy(Gio as unknown as Parameters<typeof createUPowerDisplayDeviceProxy>[0])
      .then((device) => {
        if (this.destroyed) return;
        this.device = device;
        api.connect(device, 'g-properties-changed', () => this.update());
        this.update();
      })
      .catch((error: unknown) => {
        if (this.destroyed) return;
        this.level.set('—');
        this.state.set(error instanceof Error ? error.message : 'UPower indisponible');
      });
  }

  private update(): void {
    if (!this.device) return;
    const config = this.context().config;
    try {
      const info = readUPowerBatteryInfo(this.device);
      if (!info) {
        this.reading.set({ percentage: null, state: 'unknown' });
        this.level.set('—');
        this.levelTint.set(config.color);
        this.state.set('Pas de batterie');
        this.remaining.set('');
        return;
      }
      const state = info.state as BatteryState;
      this.reading.set({ percentage: info.percentage, state });
      this.level.set(`${Math.round(info.percentage)} %`);
      this.levelTint.set(levelColor(info.percentage, state, config.color));
      this.state.set(stateLabel(state));
      this.remaining.set(remainingText(state, info.timeToEmptySeconds, info.timeToFullSeconds));
    }
    catch (error) {
      this.state.set(error instanceof Error ? error.message : String(error));
    }
    finally {
      this.shrinkToFit?.();
    }
  }

  /**
   * Called by widget.ts with the root actor: the text is refitted whenever the widget is resized.
   * The signal connections are disconnected by g-os when the widget is destroyed.
   */
  bindSize(root: object): void {
    this.shrinkToFit = fitOnResize(this.context().api, root, this.scale);
  }

  showState(): boolean {
    return this.context().config['show-state'];
  }

  /** There is no time left to show once the battery is full. */
  showTime(): boolean {
    return this.context().config['show-time'] && this.remaining.get() !== '';
  }

  levelStyle(): string {
    const config = this.context().config;
    return textStyle(config['level-size'] * this.scale.get(), this.levelTint.get() || config.color, true);
  }

  textStyle(): string {
    const config = this.context().config;
    return textStyle(config['text-size'] * this.scale.get(), config.color, false);
  }
}
