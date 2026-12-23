import {Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  INVALID_TIMEZONE, skyIcon, worldClockCompact, worldClockFormats, worldClockTitle, type WorldClockFormats,
} from './world-clock-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface WorldClockConfig {
  readonly city: string;
  readonly timezone: string;
  readonly 'twelve-hour': boolean;
  readonly [key: string]: string | number | boolean;
}

@Component({selector: 'g-os-world-clock-widget', templateUrl: './widget.component.gtpl'})
export default class WorldClockWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'world-clock-widget';
  readonly context = input.required<GosWidgetContext<WorldClockConfig>>();
  readonly time = signal('');
  readonly date = signal('');
  private readonly hour = signal(12);
  private formats: WorldClockFormats | null = null;

  onInit(): void {
    const {api, config} = this.context();
    this.formats = worldClockFormats(config.timezone, config['twelve-hour']);
    const update = () => {
      if (!this.formats) return;
      const now = new Date(api.wallTime());
      this.time.set(this.formats.time.format(now));
      this.date.set(this.formats.date.format(now));
      this.hour.set(Number(this.formats.hour.format(now)) % 24);
    };
    // Disconnected by g-os when the view is destroyed.
    api.watchClock(update);
    update();
    const { compact, compactFormat } = api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(worldClockCompact(config.city, this.valueText(), this.hour.get(), compactFormat)));
  }

  title(): string {
    return worldClockTitle(this.context().config.city);
  }

  skyIcon(): string {
    return skyIcon(this.hour.get());
  }

  valueText(): string {
    return this.formats ? this.time.get() : INVALID_TIMEZONE;
  }

}
