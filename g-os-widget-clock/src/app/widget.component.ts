import {Component, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import { clockShowsDate, clockTexts, type ClockFormat } from './clock-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface ClockConfig {
  readonly format: ClockFormat;
  readonly 'show-date': boolean;
  readonly [key: string]: string | number | boolean;
}

@Component({ selector: 'g-os-clock-widget', templateUrl: './widget.component.gtpl' })
export default class ClockWidgetComponent {
  readonly context = input.required<GosWidgetContext<ClockConfig>>();
  readonly time = signal('');
  readonly date = signal('');

  onInit(): void {
    const update = () => {
      const texts = clockTexts(this.context().api.now(), this.context().config.format, this.context().api.clockTimeText());
      this.time.set(texts.time);
      this.date.set(texts.date);
    };
    // Disconnected by g-os when the view is destroyed.
    this.context().api.watchClock(update);
    update();
  }

  /** The date is shown on the desktop and in the Dock detail panel, not in the compact Dock formats. */
  showDate(): boolean {
    return clockShowsDate(this.context().config['show-date'], this.context().target);
  }
}
