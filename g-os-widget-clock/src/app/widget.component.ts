import {Component, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import { DATE_PATTERN, timePattern, type ClockFormat } from './clock-format.ts';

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
      const now = this.context().api.now();
      const pattern = timePattern(this.context().config.format);
      this.time.set(pattern ? now.format(pattern) : this.context().api.clockTimeText());
      this.date.set(now.format(DATE_PATTERN));
    };
    // Disconnected by g-os when the view is destroyed.
    this.context().api.watchClock(update);
    update();
  }

  /** The date is shown on the desktop and in the Dock detail panel, not in the compact Dock formats. */
  showDate(): boolean {
    return this.context().config['show-date'] && this.context().target === 'desktop';
  }
}
