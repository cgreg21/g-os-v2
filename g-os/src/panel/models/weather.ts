/** The answers of Open-Meteo, checked and translated. Plain data, so that it can be tested with Node. */

export interface WeatherLocation {
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
}

export interface WeatherHour {
  /** Local time of the place: « 2026-12-23T21:00 ». */
  readonly time: string;
  readonly temperature: number;
  readonly icon: string;
}

export interface WeatherDay {
  readonly date: string;
  readonly minimum: number;
  readonly maximum: number;
  readonly rainProbability: number;
  readonly condition: string;
  readonly icon: string;
}

export interface WeatherSnapshot {
  readonly location: string;
  readonly temperature: number;
  readonly condition: string;
  readonly icon: string;
  readonly time: string;
  /** These may be missing from an answer. */
  readonly feelsLike: number | null;
  /** In percent. */
  readonly humidity: number | null;
  /** In kilometres per hour. */
  readonly wind: number | null;
  /** From the present hour. */
  readonly hours: readonly WeatherHour[];
  readonly forecast: readonly WeatherDay[];
}

/** What is asked for: the present, the next hours and the next days. */
export const WEATHER_FIELDS = 'current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m'
  + '&hourly=temperature_2m,weather_code,is_day&forecast_hours=7'
  + '&daily=weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max&forecast_days=5&timezone=auto';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Réponse météo invalide');
  return value as Record<string, unknown>;
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const numberOrNull = (value: unknown): number | null => (isNumber(value) ? value : null);

export function parseWeatherLocation(data: unknown): WeatherLocation {
  const results = record(data).results;
  if (!Array.isArray(results) || !results.length) throw new Error('Ville introuvable ; préciser le nom de la ville');
  const first = record(results[0]);
  if (typeof first.name !== 'string' || !isNumber(first.latitude) || !isNumber(first.longitude)
    || Math.abs(first.latitude) > 90 || Math.abs(first.longitude) > 180) throw new Error('Coordonnées météo invalides');
  return {
    name: [first.name, first.admin1, first.country].filter((value) => typeof value === 'string').join(', '),
    latitude: first.latitude, longitude: first.longitude,
  };
}

export function weatherCondition(code: number, isDay: boolean): { condition: string; icon: string } {
  if (code === 0) return { condition: 'Ciel dégagé', icon: isDay ? 'weather-clear-symbolic' : 'weather-clear-night-symbolic' };
  if ([1, 2].includes(code)) return { condition: 'Éclaircies', icon: isDay ? 'weather-few-clouds-symbolic' : 'weather-few-clouds-night-symbolic' };
  if (code === 3) return { condition: 'Couvert', icon: 'weather-overcast-symbolic' };
  if ([45, 48].includes(code)) return { condition: 'Brouillard', icon: 'weather-fog-symbolic' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { condition: 'Neige', icon: 'weather-snow-symbolic' };
  if ([95, 96, 99].includes(code)) return { condition: 'Orages', icon: 'weather-storm-symbolic' };
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { condition: 'Pluie', icon: 'weather-showers-symbolic' };
  return { condition: `Code météo ${code}`, icon: 'weather-severe-alert-symbolic' };
}

/** The rows of a table given by columns; empty when a column is missing or a value is wrong: the rest is still shown. */
function rows<Row>(table: unknown, columns: readonly string[], read: (values: readonly unknown[]) => Row | null): Row[] {
  if (!table || typeof table !== 'object') return [];
  const lists = columns.map((name) => (table as Record<string, unknown>)[name]);
  if (!lists.every(Array.isArray)) return [];
  const found = (lists[0] as unknown[]).map((_value, index) => read((lists as unknown[][]).map((list) => list[index])));
  return found.includes(null) ? [] : found as Row[];
}

function readHour([time, temperature, code, isDay]: readonly unknown[]): WeatherHour | null {
  if (typeof time !== 'string' || !/T\d{2}:/.test(time) || !isNumber(temperature) || !isNumber(code)) return null;
  return { time, temperature, icon: weatherCondition(code, isDay !== 0).icon };
}

function readDay([date, minimum, maximum, rain, code]: readonly unknown[]): WeatherDay | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !isNumber(minimum) || !isNumber(maximum) || !isNumber(code)
    || !isNumber(rain) || rain < 0 || rain > 100) return null;
  return { date, minimum, maximum, rainProbability: rain, ...weatherCondition(code, true) };
}

export function parseWeather(data: unknown, location: string): WeatherSnapshot {
  const response = record(data);
  const current = record(response.current);
  if (!isNumber(current.temperature_2m) || !isNumber(current.weather_code) || typeof current.time !== 'string'
    || (current.is_day !== 0 && current.is_day !== 1)) throw new Error('Mesure météo incomplète');
  return {
    location, temperature: current.temperature_2m, time: current.time,
    feelsLike: numberOrNull(current.apparent_temperature), humidity: numberOrNull(current.relative_humidity_2m), wind: numberOrNull(current.wind_speed_10m),
    hours: rows(response.hourly, ['time', 'temperature_2m', 'weather_code', 'is_day'], readHour),
    forecast: rows(response.daily, ['time', 'temperature_2m_min', 'temperature_2m_max', 'precipitation_probability_max', 'weather_code'], readDay),
    ...weatherCondition(current.weather_code, current.is_day === 1),
  };
}
