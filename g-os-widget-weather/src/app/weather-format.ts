/** Formats of the weather widget, kept apart from GJS so they can be tested with Node. */
import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

export interface WeatherDay {
  readonly date: string;
  readonly minimum: number;
  readonly maximum: number;
  readonly rainProbability: number;
  readonly icon?: string;
}

export interface WeatherHour {
  readonly time: string;
  readonly temperature: number;
  readonly icon: string;
}

/** The first versions of g-os give neither the hours nor what is optional here. */
export interface WeatherData {
  readonly icon?: string;
  readonly temperature: number;
  readonly location: string;
  readonly condition: string;
  readonly time?: string;
  readonly feelsLike?: number | null;
  readonly humidity?: number | null;
  readonly wind?: number | null;
  readonly hours?: readonly WeatherHour[];
  readonly forecast: readonly WeatherDay[];
}

/** What g-os gives on each change of the weather. */
export interface WeatherUpdate {
  readonly weather?: WeatherData | null;
  readonly error?: string | null;
  readonly city: string;
}

/** A column of the next hours. */
export interface HourColumn {
  readonly key: string;
  readonly hour: string;
  readonly icon: string;
  readonly temperature: string;
}

/** A line of the forecast. */
export interface DayRow {
  readonly key: string;
  readonly name: string;
  readonly icon: string;
  readonly rain: string;
  readonly temperatures: string;
}

const SHOWN_HOURS = 6;
/** Both sides of a card, in pixels. */
const PADDING = 30;
/** Under this, the rain is not worth telling. */
const RAIN_TOLD = 10;
/** On the desktop, in pixels: a line of the forecast, and what is above the first one. */
const DAY_HEIGHT = 22;
const ABOVE_DAYS = 156;

/** The icon of the theme in full colour; the Shell takes the symbolic one when the theme has no other. */
const colored = (icon = 'weather-overcast'): string => icon.replace(/-symbolic$/, '');
const degrees = (value: number): string => `${Math.round(value)}°`.replace(/^-0/, '0');

/** The icon: the warning icon on error, the weather icon otherwise. */
export function weatherIcon({ error, weather }: WeatherUpdate): string {
  return error ? 'weather-severe-alert' : colored(weather?.icon);
}

/** « Lannion » for « Lannion, Bretagne, France ». */
export function placeName(location: string): string {
  return location.split(',')[0]!.trim();
}

/** What to say while there is no weather. */
function missing({ error, city }: WeatherUpdate): string {
  if (error) return 'Météo indisponible';
  return city.trim() ? 'Chargement…' : 'Ville non configurée';
}

/** The value of the card: the temperature, or what is missing. */
export function valueText(update: WeatherUpdate): string {
  return update.weather ? degrees(update.weather.temperature) : missing(update);
}

/** Beside the temperature: the condition, or the reason why there is no weather. */
export function statusText({ weather, error, city }: WeatherUpdate): string {
  if (weather) return error ? 'Dernière mesure connue' : weather.condition;
  if (error) return error;
  return city.trim() ? '' : 'À choisir dans les préférences de la barre';
}

export function feelsLikeText(weather: WeatherData | null | undefined): string {
  return weather?.feelsLike == null ? '' : `Ressenti ${degrees(weather.feelsLike)}`;
}

/** « Vent 10 km/h · Humidité 89 % ». */
export function airText(weather: WeatherData | null | undefined): string {
  return [
    weather?.wind == null ? '' : `Vent ${Math.round(weather.wind)} km/h`,
    weather?.humidity == null ? '' : `Humidité ${Math.round(weather.humidity)} %`,
  ].filter(Boolean).join(' · ');
}

/** The hours after the present one. */
export function hourColumns(weather: WeatherData | null | undefined): HourColumn[] {
  const now = weather?.time?.slice(0, 13) ?? '';
  return (weather?.hours ?? []).filter(({ time }) => time.slice(0, 13) > now).slice(0, SHOWN_HOURS)
    .map(({ time, icon, temperature }) => ({ key: time, hour: `${Number(time.slice(11, 13))} h`, icon: colored(icon), temperature: degrees(temperature) }));
}

/** The width of an hour in a card, from the width of the card in pixels. */
export function hourWidth(width: number): number {
  return Math.floor((width - PADDING) / SHOWN_HOURS);
}

/** The first `count` days: « Aujourd’hui », then their names. */
export function dayRows(weather: WeatherData | null | undefined, count: number): DayRow[] {
  const today = weather?.time?.slice(0, 10);
  return (weather?.forecast ?? []).slice(0, count).map(({ date, icon, minimum, maximum, rainProbability }) => {
    const name = date === today ? 'Aujourd’hui' : new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' });
    return {
      key: date, name: name.charAt(0).toUpperCase() + name.slice(1), icon: colored(icon),
      rain: rainProbability >= RAIN_TOLD ? `Pluie ${Math.round(rainProbability)} %` : '',
      temperatures: `${degrees(minimum)} / ${degrees(maximum)}`,
    };
  });
}

/** How many days a card of the desktop has room for, from its height in pixels. */
export function daysFor(height: number): number {
  return Math.max(0, Math.floor((height - ABOVE_DAYS) / DAY_HEIGHT));
}

/** What g-os shows in the bar, with a symbolic icon like the others, and in the Dock, in full colour. */
export function weatherCompact(update: WeatherUpdate, format: CompactFormat): CompactView {
  const { weather } = update;
  const icon = `${weatherIcon(update)}-symbolic`;
  const name = weather ? `${placeName(weather.location)} — ${valueText(update)}, ${weather.condition}` : [missing(update), statusText(update)].filter(Boolean).join(' — ');
  if (format === 'line') return { pictures: [{ icon }], title: valueText(update), detail: weather ? placeName(weather.location) : '', name };
  if (format === 'square') return { pictures: [{ icon, colored: true, text: weather ? valueText(update) : '' }], name };
  return { pictures: [{ icon, colored: true }], title: valueText(update), detail: statusText(update), name };
}
