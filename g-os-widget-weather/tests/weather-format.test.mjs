import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastRows, statusText, topbarText, valueText, weatherIcon } from '../dist/app/weather-format.js';

const weather = {
  icon: 'weather-showers-symbolic', temperature: 12.6, location: 'Paris', condition: 'Pluie',
  forecast: [{ date: '2026-12-21', minimum: 4.2, maximum: 9.7, rainProbability: 60.4 }],
};

test('the icon drops the symbolic suffix and warns on error', () => {
  assert.equal(weatherIcon({ weather, city: 'Paris' }), 'weather-showers');
  assert.equal(weatherIcon({ error: 'hors ligne', city: 'Paris' }), 'weather-severe-alert');
  assert.equal(weatherIcon({ city: 'Paris' }), 'weather-overcast');
});

test('the texts follow the weather, the error and the configured city', () => {
  assert.equal(topbarText({ weather, city: 'Paris' }), '13 °C · Paris');
  assert.equal(valueText({ weather, city: 'Paris' }), '13 °C');
  assert.equal(topbarText({ error: 'hors ligne', city: 'Paris' }), 'Météo indisponible');
  assert.equal(valueText({ city: '' }), 'Ville non configurée');
  assert.equal(valueText({ city: 'Paris' }), 'Chargement…');
  assert.equal(statusText({ error: 'hors ligne', weather, city: 'Paris' }), 'Dernière mesure — hors ligne');
  assert.equal(statusText({ weather, city: 'Paris' }), 'Paris · Pluie');
  assert.equal(statusText({ city: '' }), 'Configurer la ville dans les préférences de la barre');
});

test('each forecast day reads as a line, with its dates reversed', () => {
  assert.deepEqual(forecastRows(weather), [{ key: 0, text: '21/12 · 4–10 °C · Pluie 60 %' }]);
  assert.deepEqual(forecastRows({ ...weather, forecast: [] }), [{ key: 0, text: 'Prévisions indisponibles' }]);
  assert.deepEqual(forecastRows(null), []);
});
