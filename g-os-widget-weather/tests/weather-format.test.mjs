import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  airText, dayRows, daysFor, feelsLikeText, hourColumns, hourWidth, statusText, topbarText, valueText, weatherIcon,
} from '../dist/app/weather-format.js';

const day = { date: '2026-12-21', minimum: -0.2, maximum: 9.7, rainProbability: 60.4, icon: 'weather-showers-symbolic' };
const weather = {
  icon: 'weather-showers-symbolic', temperature: 12.6, location: 'Paris, Île-de-France, France', condition: 'Pluie',
  time: '2026-12-21T22:45', feelsLike: 6.9, wind: 9.8, humidity: 89,
  hours: ['2026-12-21T22:00', '2026-12-21T23:00', '2026-12-22T00:00'].map((time) => ({ time, temperature: 8.6, icon: 'weather-clear-night-symbolic' })),
  forecast: [day, { ...day, date: '2026-12-22', rainProbability: 4 }],
};

test('the icon drops the symbolic suffix and warns on error', () => {
  assert.equal(weatherIcon({ weather, city: 'Paris' }), 'weather-showers');
  assert.equal(weatherIcon({ error: 'hors ligne', city: 'Paris' }), 'weather-severe-alert');
  assert.equal(weatherIcon({ city: 'Paris' }), 'weather-overcast');
});

test('the texts follow the weather, the error and the configured city', () => {
  assert.equal(topbarText({ weather, city: 'Paris' }), '13 °C · Paris');
  assert.equal(valueText({ weather, city: 'Paris' }), '13°');
  assert.equal(topbarText({ error: 'hors ligne', city: 'Paris' }), 'Météo indisponible');
  assert.equal(valueText({ city: '' }), 'Ville non configurée');
  assert.equal(valueText({ city: 'Paris' }), 'Chargement…');
  assert.equal(statusText({ error: 'hors ligne', weather, city: 'Paris' }), 'Dernière mesure connue');
  assert.equal(statusText({ error: 'hors ligne', city: 'Paris' }), 'hors ligne');
  assert.equal(statusText({ weather, city: 'Paris' }), 'Pluie');
  assert.equal(feelsLikeText(weather), 'Ressenti 7°');
  assert.equal(airText(weather), 'Vent 10 km/h · Humidité 89 %');
  assert.equal(feelsLikeText({ ...weather, feelsLike: null }) + airText({ ...weather, wind: null, humidity: undefined }), '');
});

test('the next hours start after the present one, and go past midnight', () => {
  assert.deepEqual(hourColumns(weather).map(({ hour, icon, temperature }) => [hour, icon, temperature]),
    [['23 h', 'weather-clear-night', '9°'], ['0 h', 'weather-clear-night', '9°']]);
  assert.deepEqual(hourColumns({ ...weather, hours: undefined }), []);
});

test('each day has its name, and its rain when it is likely', () => {
  assert.deepEqual(dayRows(weather, 5).map(({ name, rain, temperatures }) => [name, rain, temperatures]),
    [['Aujourd’hui', 'Pluie 60 %', '0° / 10°'], ['Mardi', '', '0° / 10°']]);
  assert.equal(dayRows(weather, 1).length, 1);
  assert.deepEqual(dayRows(null, 5), []);
});

test('a taller card has more days, a wider one wider hours', () => {
  assert.equal(hourWidth(288), 43);
  assert.deepEqual([192, 224, 288].map(daysFor), [1, 3, 6]);
});
