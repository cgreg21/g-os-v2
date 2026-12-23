import {Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  airText, dayRows, daysFor, feelsLikeText, hourColumns, hourWidth, placeName, statusText, valueText, weatherCompact, weatherIcon,
  type DayRow, type HourColumn, type WeatherUpdate,
} from './weather-format.ts';

/** The weather widget has no configuration of its own: the city is set in the top bar preferences. */
export interface WeatherConfig {
  readonly [key: string]: string | number | boolean;
}

/** A cell of the desktop grid, in pixels, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const DEFAULT_COLUMNS = 9;
const DEFAULT_ROWS = 7;

@Component({selector: 'g-os-weather-widget', templateUrl: './widget.component.gtpl'})
export default class WeatherWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'weather-widget';
  readonly context = input.required<GosWidgetContext<WeatherConfig>>();
  readonly update = signal<WeatherUpdate>({city: ''});

  onInit(): void {
    // g-os calls back at once with the current weather, then on each change.
    const { compact, compactFormat, setEmpty } = this.context().api as unknown as CompactApi;
    this.context().api.watchWeather((next) => this.update.set(next as unknown as WeatherUpdate));
    effect(() => setEmpty(!this.hasWeather()));
    if (compactFormat) effect(() => compact(weatherCompact(this.update.get(), compactFormat)));
  }

  /** In a menu of the bar or of the Dock, the height follows the content. */
  isPanel(): boolean {
    return Boolean((this.context().raw as {panel?: boolean}).panel);
  }

  hasWeather(): boolean {
    return Boolean(this.update.get().weather);
  }

  title(): string {
    const {weather} = this.update.get();
    return weather ? placeName(weather.location) : 'Météo';
  }

  icon(): string {
    return weatherIcon(this.update.get());
  }

  valueText(): string {
    return valueText(this.update.get());
  }

  statusText(): string {
    return statusText(this.update.get());
  }

  feelsLikeText(): string {
    return feelsLikeText(this.update.get().weather);
  }

  /** Only in a menu, which has the room. */
  airText(): string {
    return this.isPanel() ? airText(this.update.get().weather) : '';
  }

  hours(): HourColumn[] {
    return hourColumns(this.update.get().weather);
  }

  /** The hours share the width of the card, which a menu makes as wide as by default. */
  hourWidth(): number {
    return hourWidth((this.isPanel() ? DEFAULT_COLUMNS : this.cells('columns') || DEFAULT_COLUMNS) * CELL);
  }

  private cells(side: 'columns' | 'rows'): number {
    return Number(this.context().instance[side]) || 0;
  }

  days(): DayRow[] {
    const rows = this.cells('rows') || DEFAULT_ROWS;
    return dayRows(this.update.get().weather, this.isPanel() ? Infinity : daysFor(rows * CELL));
  }
}
