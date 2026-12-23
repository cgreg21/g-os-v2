import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWeather, parseWeatherLocation } from '../dist/panel/models/weather.js';

const answer = {
  current: { time: '2026-12-23T20:45', temperature_2m: 9, weather_code: 3, is_day: 0, apparent_temperature: 6.9, relative_humidity_2m: 89, wind_speed_10m: 9.8 },
  hourly: { time: ['2026-12-23T20:00', '2026-12-24T09:00'], temperature_2m: [9.2, 8], weather_code: [0, 0], is_day: [0, 1] },
  daily: { time: ['2026-12-23'], weather_code: [61], temperature_2m_min: [6], temperature_2m_max: [10.2], precipitation_probability_max: [35] },
};

test('an answer gives the present, the next hours and the next days', () => {
  const weather = parseWeather(answer, 'Paris');
  assert.deepEqual([weather.temperature, weather.condition, weather.feelsLike, weather.humidity, weather.wind], [9, 'Couvert', 6.9, 89, 9.8]);
  assert.deepEqual(weather.hours.map(({ icon }) => icon), ['weather-clear-night-symbolic', 'weather-clear-symbolic']);
  assert.deepEqual(weather.forecast, [{ date: '2026-12-23', minimum: 6, maximum: 10.2, rainProbability: 35, condition: 'Pluie', icon: 'weather-showers-symbolic' }]);
});

test('what is missing or wrong is left out, but the present is needed', () => {
  const { current } = answer;
  const bare = parseWeather({ current: { ...current, apparent_temperature: null, wind_speed_10m: undefined }, hourly: { time: ['x'] } }, 'Paris');
  assert.deepEqual([bare.feelsLike, bare.wind, bare.hours, bare.forecast], [null, null, [], []]);
  assert.deepEqual(parseWeather({ ...answer, daily: { ...answer.daily, temperature_2m_min: [null] } }, 'Paris').forecast, []);
  assert.throws(() => parseWeather({ current: { ...current, temperature_2m: null } }, 'Paris'), /incomplète/);
  assert.throws(() => parseWeather(null, 'Paris'), /invalide/);
});

test('a place has a name and coordinates', () => {
  const place = { name: 'Paris', admin1: 'Île-de-France', country: 'France', latitude: 48.85, longitude: 2.35 };
  assert.equal(parseWeatherLocation({ results: [place] }).name, 'Paris, Île-de-France, France');
  assert.throws(() => parseWeatherLocation({}), /introuvable/);
  assert.throws(() => parseWeatherLocation({ results: [{ ...place, latitude: 99 }] }), /invalides/);
});
