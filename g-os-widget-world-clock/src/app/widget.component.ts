import {Component, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import {
  INVALID_TIMEZONE, worldClockFormats, worldClockTitle, worldClockTopText, type WorldClockFormats,
} from './world-clock-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface WorldClockConfig {
  readonly city: string;
  readonly timezone: string;
  readonly 'twelve-hour': boolean;
  readonly [key: string]: string | number | boolean;
}

@Component({selector: 'g-os-world-clock-widget', templateUrl: './widget.component.gtpl'})
export default class WorldClockWidgetComponent {
  readonly context = input.required<GosWidgetContext<WorldClockConfig>>();
  readonly time = signal('');
  readonly date = signal('');
  private formats: WorldClockFormats | null = null;

  onInit(): void {
    const {api, config} = this.context();
    this.formats = worldClockFormats(config.timezone, config['twelve-hour']);
    const update = () => {
      if (!this.formats) return;
      const now = new Date(api.wallTime());
      this.time.set(this.formats.time.format(now));
      this.date.set(this.formats.date.format(now));
    };
    // Disconnected by g-os when the view is destroyed.
    api.watchClock(update);
    update();
  }

  title(): string {
    return worldClockTitle(this.context().config.city);
  }

  topbarText(): string {
    return this.formats ? worldClockTopText(this.context().config.city, this.time.get()) : INVALID_TIMEZONE;
  }

  valueText(): string {
    return this.formats ? this.time.get() : INVALID_TIMEZONE;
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

  isSquare(): boolean {
    return this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card world-clock-widget`;
  }
}
