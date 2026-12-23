import assert from 'node:assert/strict';
import test from 'node:test';
import { wifiCode, wifiSecurity } from '../src/panel/models/wifi-code.ts';

test('the code of a network has its name, its security and its password', () => {
  assert.equal(wifiCode({ name: 'Maison', security: 'WPA', password: 'secret', hidden: false }), 'WIFI:T:WPA;S:Maison;P:secret;;');
  assert.equal(wifiCode({ name: 'Libre', security: 'nopass', password: '', hidden: true }), 'WIFI:T:nopass;S:Libre;H:true;;');
});

test('the characters of the code itself are escaped', () => {
  assert.equal(wifiCode({ name: 'a;b', security: 'WPA', password: 'c:d\\e,"f', hidden: false }), 'WIFI:T:WPA;S:a\\;b;P:c\\:d\\\\e\\,\\"f;;');
});

test('a network where each person has an account cannot be shared', () => {
  assert.equal(wifiSecurity('wpa-eap'), null);
  assert.equal(wifiSecurity('sae'), 'WPA');
  assert.equal(wifiSecurity(null), 'nopass');
});
