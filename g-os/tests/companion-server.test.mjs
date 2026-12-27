// The server for real: gjs, TLS and WebSocket. Skipped where gjs is not installed.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { crc32, deflateSync } from 'node:zlib';

const PORT = 47911;
const program = resolve(import.meta.dirname, '../dist/companion-server.js');
const skip = spawnSync('gjs', ['--version']).status === 0 ? false : 'gjs manquant';

function call(path, { method = 'GET', token, body } = {}) {
  return new Promise((done, failed) => {
    const sent = request({ host: '127.0.0.1', port: PORT, path, method, rejectUnauthorized: false, agent: false,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {}) } }, (answer) => {
      const parts = [];
      const fingerprint = answer.socket.getPeerCertificate().fingerprint256?.replaceAll(':', '').toLowerCase();
      answer.on('data', (part) => parts.push(part));
      answer.on('end', () => done({ status: answer.statusCode, body: Buffer.concat(parts), fingerprint }));
    });
    sent.on('error', failed);
    sent.end(body);
  });
}

/** A black PNG of this size. */
function widePicture(width, height) {
  const chunk = (type, data) => {
    const named = Buffer.concat([Buffer.from(type), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(named));
    return Buffer.concat([size, named, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height))), chunk('IEND', Buffer.alloc(0))]);
}

test('pairing, rights, files and pictures', { skip, timeout: 30_000 }, async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'g-os-companion-'));
  const files = join(folder, 'files');
  const server = spawn('gjs', ['-m', program, join(folder, 'data'), files, 'Banc', `${PORT}`], { stdio: ['pipe', 'pipe', 'inherit'] });
  t.after(() => { server.kill(); rmSync(folder, { recursive: true }); });
  const events = [];
  const waiting = [];
  createInterface({ input: server.stdout }).on('line', (line) => {
    const event = JSON.parse(line);
    const index = waiting.findIndex(({ name }) => name === event.e);
    if (index >= 0) waiting.splice(index, 1)[0].done(event);
    else events.push(event);
  });
  const next = (name) => new Promise((done) => {
    const index = events.findIndex(({ e }) => e === name);
    if (index >= 0) done(events.splice(index, 1)[0]);
    else waiting.push({ name, done });
  });
  const order = (value) => server.stdin.write(`${JSON.stringify(value)}\n`);

  await next('ready');
  assert.equal(statSync(join(folder, 'data/key.pem')).mode & 0o077, 0);
  assert.equal((await call('/nulle-part')).status, 404);
  for (const path of ['/ws', '/cover', '/wallpaper?id=a', '/icon?name=app:a', '/files']) assert.equal((await call(path)).status, 401, path);
  const pair = (secret) => call('/pair', { method: 'POST', body: JSON.stringify({ secret, name: 'Pixel' }) });
  assert.equal((await pair('')).status, 403);

  order({ c: 'pair', on: true });
  const link = new URL((await next('link')).link);
  assert.equal((await pair('faux')).status, 403);
  const paired = await pair(link.searchParams.get('s'));
  assert.equal(paired.status, 200);
  assert.equal(paired.fingerprint, link.searchParams.get('f'));
  assert.equal((await pair(link.searchParams.get('s'))).status, 403, 'le secret ne sert qu’une fois');
  const { token } = JSON.parse(paired.body);
  const { device } = await next('paired');
  assert.equal(device.name, 'Pixel');
  assert.equal(device.hash, createHash('sha256').update(token).digest('hex'));

  const body = Buffer.alloc(5_000_000, 'g-os');
  for (const expected of ['photo.bin', 'photo (2).bin']) {
    assert.equal((await call(`/files?name=${encodeURIComponent('photo.bin')}`, { method: 'POST', token, body })).status, 204);
    const { path, id } = await next('file');
    assert.equal(id, device.id);
    assert.equal(path, join(files, expected));
    assert.ok(readFileSync(path).equals(body));
  }
  assert.equal((await call('/files?name=x', { method: 'POST', token: 'faux', body: 'x' })).status, 401);
  assert.equal(readdirSync(files).length, 2);

  assert.equal((await call('/cover', { token })).status, 404);
  // Wider than what is sent.
  const picture = join(folder, 'fond.png');
  writeFileSync(picture, widePicture(2400, 30));
  order({ c: 'wallpaper', path: picture, id: 'un' });
  const wallpaper = await call('/wallpaper?id=un', { token });
  assert.equal(wallpaper.status, 200);
  assert.equal(wallpaper.body.readUInt16BE(0), 0xffd8, 'JPEG');
  assert.equal((await call('/wallpaper?id=ancien', { token })).status, 404);
  assert.equal((await call(`/wallpaper?id=${encodeURIComponent(picture)}`, { token })).status, 404);
  order({ c: 'wallpaper', path: '', id: '' });
  assert.equal((await call('/wallpaper?id=', { token })).status, 404);
  const icon = call('/icon?name=action%3Aa', { token });
  const asked = await next('icon');
  assert.equal(asked.name, 'action:a');
  order({ c: 'icon', n: asked.n, path: resolve(import.meta.dirname, '../icons/gnome-logo-symbolic.svg') });
  assert.equal((await icon).body.subarray(1, 4).toString(), 'PNG');

  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  const socket = new WebSocket(`wss://127.0.0.1:${PORT}/ws`, { headers: { Authorization: `Bearer ${token}` } });
  const heard = new Promise((done) => socket.addEventListener('message', ({ data }) => done(JSON.parse(data)), { once: true }));
  assert.equal((await next('online')).id, device.id);
  order({ c: 'send', message: { t: 'state', audio: { volume: 0.5 } } });
  assert.deepEqual(await heard, { t: 'state', audio: { volume: 0.5 } });
  socket.send(JSON.stringify({ t: 'text', s: 'é\n' }));
  assert.deepEqual((await next('request')).request, { t: 'text', s: 'é\n' });
  // Removed in the preferences: disconnected at once.
  order({ c: 'devices', devices: [] });
  assert.equal((await next('offline')).id, device.id);
  assert.equal((await call('/cover', { token })).status, 401);
});
