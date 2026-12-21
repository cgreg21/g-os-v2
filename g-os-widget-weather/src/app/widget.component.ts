import {
  Component, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {
  forecastRows, statusText, topbarText, valueText, weatherIcon, type ForecastRow, type WeatherUpdate,
} from './weather-format.ts';

/** The weather widget has no configuration of its own: the city is set in the top bar preferences. */
export interface WeatherConfig {
  readonly [key: string]: string | number | boolean;
}

@Component({selector: 'g-os-weather-widget', templateUrl: './widget.component.gtpl'})
export default class WeatherWidgetComponent {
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

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isSquareDock(): boolean {
    return this.context().target === 'dock' && this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card weather-widget`;
  }
}
