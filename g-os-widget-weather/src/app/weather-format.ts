/** Formats of the weather widget, kept apart from GJS so they can be tested with Node. */

export interface WeatherDay {
  readonly date: string;
  readonly minimum: number;
  readonly maximum: number;
  readonly rainProbability: number;
}

export interface WeatherData {
  readonly icon?: string;
  readonly temperature: number;
  readonly location: string;
  readonly condition: string;
  readonly forecast: readonly WeatherDay[];
}

/** What g-os gives on each change of the weather. */
export interface WeatherUpdate {
  readonly weather?: WeatherData | null;
  readonly error?: string | null;
  readonly city: string;
}

/** A line of the forecast. */
export interface ForecastRow {
  readonly key: number;
  readonly text: string;
}

/** The icon: the warning icon on error, the weather icon in full colour otherwise. */
export function weatherIcon(update: WeatherUpdate): string {
  return update.error ? 'weather-severe-alert' : (update.weather?.icon ?? 'weather-overcast').replace(/-symbolic$/, '');
}

/** The top bar: the temperature and the place, or what is missing. */
export function topbarText(update: WeatherUpdate): string {
  const { weather, error, city } = update;
  if (weather) return `${Math.round(weather.temperature)} °C · ${weather.location}`;
  if (error) return 'Météo indisponible';
  return city.trim() ? 'Chargement…' : 'Ville non configurée';
}

/** The value of the card: the temperature. */
export function valueText(update: WeatherUpdate): string {
  const { weather, error, city } = update;
  if (weather) return `${Math.round(weather.temperature)} °C`;
  if (error) return 'Indisponible';
  return city.trim() ? 'Chargement…' : 'Ville non configurée';
}

/** The status line of the card: the place and the condition, or the error. */
export function statusText(update: WeatherUpdate): string {
  const { weather, error, city } = update;
  if (error) return `${weather ? 'Dernière mesure — ' : ''}${error}`;
  if (weather) return `${weather.location} · ${weather.condition}`;
  return city.trim() ? '' : 'Configurer la ville dans les préférences de la barre';
}

/** One line per forecast day, or a note when the forecast is missing. */
export function forecastRows(weather: WeatherData | null | undefined): ForecastRow[] {
  if (!weather) return [];
  if (weather.forecast.length === 0) return [{ key: 0, text: 'Prévisions indisponibles' }];
  return weather.forecast.map((day, index) => {
    const date = day.date.slice(5).split('-').reverse().join('/');
    return {
      key: index,
      text: `${date} · ${Math.round(day.minimum)}–${Math.round(day.maximum)} °C · Pluie ${Math.round(day.rainProbability)} %`,
    };
  });
}
