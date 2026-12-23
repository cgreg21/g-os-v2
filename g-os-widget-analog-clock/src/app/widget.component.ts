import { Component, computed, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import { drawClock } from './analog-face.ts';
import { inkStyle, type AnalogConfig } from './analog-format.ts';

@Component({ selector: 'g-os-analog-clock-widget', templateUrl: './widget.component.gtpl' })
export default class AnalogClockWidgetComponent {
  readonly context = input.required<GosWidgetContext<AnalogConfig>>();
  private readonly now = signal(new Date());
  readonly draw = computed(() => drawClock(this.context().config, this.now()));

  /** The colour of the hands and of the marks: g-os can replace it to follow the wallpaper. */
  inkStyle(): string {
    return inkStyle(this.context().config.color);
  }

  onInit(): void {
    const { api, config } = this.context();
    // Seconds need a redraw every second; otherwise the minute change is enough. g-os disconnects both.
    const tick = () => this.now.set(new Date());
    if (config['show-seconds']) api.every(1000, tick);
    else api.watchClock(tick);
  }
}
