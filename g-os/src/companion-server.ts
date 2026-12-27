/**
 * The server of the companion application: `gjs -m companion-server.js <data folder> <downloads folder> <name> [port]`.
 * It is a program of its own, so that neither a large file nor a broken message can slow the Shell down. The Shell
 * (companion/services/companion-process.ts) writes its orders on the input and reads the events on the output, one JSON
 * object a line. The server ends with its input.
 */
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';
import type { Device } from './companion/models/protocol.ts';
import { PORT } from './companion/models/server-names.ts';
import { announce } from './companion/server/announce.ts';
import { fingerprintOf, readCertificate } from './companion/server/certificate.ts';
import { HttpServer } from './companion/server/http-server.ts';

type Order =
  | { c: 'devices'; devices: Device[] }
  | { c: 'pair'; on: boolean }
  | { c: 'send'; id?: string; message: unknown }
  | { c: 'cover'; path: string }
  | { c: 'wallpaper'; path: string; id: string }
  | { c: 'icon'; n: number; path: string };

const [data = '', downloads = '', name = 'G-OS', port = `${PORT}`] = ARGV;
const loop = new GLib.MainLoop(null, false);
const tell = (event: object): void => print(JSON.stringify(event));

function obey(server: HttpServer, order: Order): void {
  switch (order.c) {
    case 'devices': return server.allow(order.devices);
    case 'pair': return server.pair(order.on);
    case 'send': return server.send(order.message, order.id);
    case 'cover': return server.pictures.setCover(order.path);
    case 'wallpaper': return server.pictures.setWallpaper(order.path, order.id);
    case 'icon': return server.pictures.iconFound(order.n, order.path);
  }
}

function listen(input: Gio.DataInputStream, server: HttpServer): void {
  input.read_line_async(GLib.PRIORITY_DEFAULT, null, (_input, result) => {
    const [line] = input.read_line_finish_utf8(result);
    if (line === null) return loop.quit();
    try {
      obey(server, JSON.parse(line));
    } catch (error) {
      printerr('g-os companion:', error);
    }
    listen(input, server);
  });
}

try {
  const certificate = readCertificate(data);
  const fingerprint = fingerprintOf(certificate);
  const server = new HttpServer({ certificate, fingerprint, downloads, name, port: Number(port), tell });
  listen(new Gio.DataInputStream({ base_stream: new GioUnix.InputStream({ fd: 0, close_fd: false }) }), server);
  announce(name, Number(port), fingerprint);
  tell({ e: 'ready' });
  loop.run();
  server.stop();
} catch (error) {
  tell({ e: 'failed', message: error instanceof Error ? error.message : String(error) });
}
