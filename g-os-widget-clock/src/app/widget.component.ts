import {Component, effect, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import { clockCompact, clockTexts, type ClockFormat } from './clock-format.ts';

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
    const { compact, compactFormat } = this.context().api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(clockCompact(this.time.get(), this.date.get(), this.showDate(), compactFormat)));
  }

  showDate(): boolean {
    return this.context().config['show-date'];
  }
}
