import {Component, GosUtilityWidget, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import {
  forecastRows, statusText, topbarText, valueText, weatherIcon, type ForecastRow, type WeatherUpdate,
} from './weather-format.ts';

/** The weather widget has no configuration of its own: the city is set in the top bar preferences. */
export interface WeatherConfig {
  readonly [key: string]: string | number | boolean;
}

@Component({selector: 'g-os-weather-widget', templateUrl: './widget.component.gtpl'})
export default class WeatherWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'weather-widget';
  readonly context = input.required<GosWidgetContext<WeatherConfig>>();
  readonly update = signal<WeatherUpdate>({city: ''});

  onInit(): void {
    // g-os calls back at once with the current weather, then on each change.
    this.context().api.watchWeather((next) => this.update.set(next as unknown as WeatherUpdate));
  }

  title(): string {
    return 'Météo';
  }

  icon(): string {
    return weatherIcon(this.update.get());
  }

  topbarText(): string {
    return topbarText(this.update.get());
  }

  valueText(): string {
    return valueText(this.update.get());
  }

  statusText(): string {
    return statusText(this.update.get());
  }

  forecast(): ForecastRow[] {
    return forecastRows(this.update.get().weather);
  }
}
