import Gio from 'gi://Gio';
import Soup from 'gi://Soup?version=3.0';
import type { Device } from '../models/protocol.ts';
import { pairLink } from '../models/server-names.ts';
import { localAddress } from './announce.ts';
import { hashOf, randomSecret } from './certificate.ts';
import { Pictures } from './pictures.ts';
import { receiveFile } from './upload.ts';

interface Options {
  readonly certificate: Gio.TlsCertificate;
  readonly fingerprint: string;
  readonly downloads: string;
  readonly name: string;
  readonly port: number;
  tell(event: object): void;
}

/** A copied text may be 1 MiB long, and is a little longer in JSON. */
const MAX_MESSAGE = 4 * 1024 * 1024;
const MAX_PAIR_BODY = 4096;

type Query = Readonly<Record<string, string>> | null;

/**
 * Encrypted HTTP on the local network. `/pair` gives a token to who knows the secret of the QR code; everything else asks
 * for that token: `/ws` for the messages, `/files` to receive a file, `/icon`, `/cover` and `/wallpaper` for the pictures.
 */
export class HttpServer {
  readonly pictures: Pictures;
  private readonly server: Soup.Server;
  private devices: readonly Device[] = [];
  private secret = '';
  private readonly online = new Map<Soup.WebsocketConnection, string>();

  constructor(private readonly options: Options) {
    this.pictures = new Pictures(options.tell);
    const server = this.server = new Soup.Server({ tls_certificate: options.certificate });
    const early = (path: string, handler: (message: Soup.ServerMessage, device: Device, query: Query) => void) =>
      server.add_early_handler(path, (_server, message, _path, query) => {
        const device = this.deviceOf(message);
        if (device) handler(message, device, query as Query);
        else message.set_status(401, null);
      });
    // A server answers anything it does not know with an error, before the body is read.
    server.add_early_handler('/', (_server, message) => message.set_status(404, null));
    server.add_early_handler('/pair', (_server, message) => {
      if (message.get_method() !== 'POST' || !(message.get_request_headers().get_content_length() <= MAX_PAIR_BODY)) message.set_status(400, null);
    });
    server.add_handler('/pair', (_server, message) => this.answerPair(message));
    early('/icon', (message, _device, query) => this.pictures.sendIcon(message, query?.name ?? ''));
    early('/cover', (message) => this.pictures.sendCover(message));
    early('/wallpaper', (message, _device, query) => this.pictures.sendWallpaper(message, query?.id ?? ''));
    early('/files', (message, { id }, query) => {
      if (message.get_method() !== 'POST') return message.set_status(405, null);
      receiveFile(message, options.downloads, query?.name ?? '', (path) => options.tell({ e: 'file', id, path }));
    });
    early('/ws', () => {});
    server.add_websocket_handler('/ws', null, null, (_server, message, _path, connection) => {
      const device = this.deviceOf(message);
      if (device) this.welcome(connection, device.id);
      else connection.close(Soup.WebsocketCloseCode.POLICY_VIOLATION, null);
    });
    server.listen_all(options.port, Soup.ServerListenOptions.HTTPS);
  }

  stop(): void {
    this.server.disconnect();
  }

  /** The paired devices. One that is no longer there is disconnected at once. */
  allow(devices: readonly Device[]): void {
    this.devices = devices;
    for (const [connection, id] of this.online)
      if (!devices.some((device) => device.id === id)) connection.close(Soup.WebsocketCloseCode.POLICY_VIOLATION, null);
  }

  pair(on: boolean): void {
    this.secret = on ? randomSecret() : '';
    if (on) this.options.tell({ e: 'link', link: pairLink(localAddress(), this.options.port, this.options.fingerprint, this.secret, this.options.name) });
  }

  /** To one device, or to all. */
  send(message: unknown, to?: string): void {
    const text = JSON.stringify(message);
    for (const [connection, id] of this.online)
      if ((!to || id === to) && connection.get_state() === Soup.WebsocketState.OPEN) connection.send_text(text);
  }

  private deviceOf(message: Soup.ServerMessage): Device | null {
    const [scheme, token] = (message.get_request_headers().get_one('Authorization') ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    const hash = hashOf(token);
    return this.devices.find((device) => device.hash === hash) ?? null;
  }

  private answerPair(message: Soup.ServerMessage): void {
    let request: { secret?: unknown; name?: unknown };
    try {
      request = JSON.parse(new TextDecoder().decode(message.get_request_body().flatten().toArray())) ?? {};
    } catch {
      return message.set_status(400, null);
    }
    if (!this.secret || request.secret !== this.secret) return message.set_status(403, null);
    // It works once.
    this.secret = '';
    const token = randomSecret();
    const device: Device = { id: randomSecret().slice(0, 16), name: String(request.name ?? ''), hash: hashOf(token) };
    this.devices = [...this.devices, device];
    message.set_status(200, null);
    message.set_response('application/json', Soup.MemoryUse.COPY, new TextEncoder().encode(JSON.stringify({ token })));
    this.options.tell({ e: 'paired', device });
  }

  private welcome(connection: Soup.WebsocketConnection, id: string): void {
    const { tell } = this.options;
    connection.max_incoming_payload_size = MAX_MESSAGE;
    connection.keepalive_interval = 20;
    // A device that left without a word is forgotten.
    connection.keepalive_pong_timeout = 20;
    this.online.set(connection, id);
    connection.connect('message', (_connection, type, data) => {
      if (type !== Soup.WebsocketDataType.TEXT) return;
      try {
        tell({ e: 'request', id, request: JSON.parse(new TextDecoder().decode((data as any).toArray())) });
      } catch { /* Not a message of the application. */ }
    });
    connection.connect('closed', () => {
      this.online.delete(connection);
      if (![...this.online.values()].includes(id)) tell({ e: 'offline', id });
    });
    tell({ e: 'online', id });
  }
}
