import { Component, computed, effect, input, signal, type GosWidgetContext, cssColor } from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import { drawClock } from './analog-face.ts';
import type { AnalogConfig } from './analog-format.ts';
import { chosenInfos, clockCompact, neededInfos } from './infos/chosen.ts';
import { emptyReading, type InfoKind, type Reading } from './infos/readings.ts';
import { watchInfo } from './infos/sources.ts';
import { loadFace } from '../watchface/services/chosen-face.ts';
import { keepPreviews } from '../watchface/services/face-preview.ts';

@Component({ selector: 'g-os-analog-clock-widget', templateUrl: './widget.component.gtpl' })
export default class AnalogClockWidgetComponent {
  readonly context = input.required<GosWidgetContext<AnalogConfig>>();
  private readonly now = signal(new Date());
  private readonly readings = signal<Readonly<Partial<Record<InfoKind, Reading>>>>({});
  private readonly face = computed(() => loadFace(this.context().api, this.shown().face));
  readonly draw = computed(() => drawClock(this.face(), this.shown(), this.now(), chosenInfos(this.shown(), this.face().face.slots, this.reading)));
  private readonly reading = (kind: InfoKind): Reading => this.readings()[kind] ?? emptyReading(kind);

  /** In the bar the clock is as tall as a letter: only the first face can be read. */
  private shown(): AnalogConfig {
    const { config, target } = this.context();
    return target === 'topbar' ? { ...config, face: 'classic', shape: 'round' } : config;
  }

  /** The colour of the hands and of the marks: g-os can replace it to follow the wallpaper. */
  inkStyle(): string {
    return `color: ${cssColor(this.context().config.color)};`;
  }

  onInit(): void {
    const { api, config, target } = this.context();
    // Seconds need a redraw every second; otherwise the minute change is enough. g-os disconnects both.
    const tick = () => this.now.set(new Date());
    if (config['show-seconds']) api.every(1000, tick);
    else api.watchClock(tick);
    const { compact, compactFormat } = api as unknown as CompactApi;
    for (const kind of neededInfos(config, this.face().face.slots, target, compactFormat)) watchInfo(api, kind, (reading) => this.readings.set({ ...this.readings(), [kind]: reading }));
    keepPreviews(api);
    // In the Dock, g-os places the dial, and the texts beside it.
    if (target === 'dock') effect(() => compact(clockCompact(config, this.now(), this.draw(), this.reading, compactFormat === 'large')));
  }
}
