import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { QrCode } from 'resource:///org/gnome/shell/ui/qrCode.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler, mountShellView, ShellModal } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import { openLocation } from '../../core/services/apps.ts';
import type { DesktopToggleService } from '../../core/services/desktop-toggle-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { ExtensionInfo } from '../../core/services/tokens.ts';
import type { MediaService } from '../../media/services/media-service.ts';
import type { PanelDataService } from '../../panel/services/panel-data-service.ts';
import type { ScreenToolsService } from '../../screen-tools/services/screen-tools-service.ts';
import type { SearchService } from '../../search/services/search-service.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';
import { PairView } from '../components/pair-view.ts';
import { deviceName, readAppDecks, readDeck, readDevices, readRequest, type Request, type ServerEvent, withAppDeck } from '../models/protocol.ts';
import { CompanionActions } from './companion-actions.ts';
import { CompanionNotices } from './companion-notices.ts';
import { CompanionProcess } from './companion-process.ts';
import { CompanionState } from './companion-state.ts';
import { RemoteInput } from './remote-input.ts';

const ENABLED = 'companion-enabled';
const DEVICES = 'companion-devices';
const DECK = 'companion-deck';
const APP_DECKS = 'companion-app-decks';
const PAIRING = 'companion-pairing';
const CODE_SIZE = 260;
/** The code of the screen is worth nothing after this, in ms. */
const PAIR_TIME = 180_000;
/** A server that stops is started again, a little later each time; after a minute without trouble, the count is forgotten. */
const RESTARTS = [500, 2000, 5000];
const QUIET = 60_000;

/**
 * The Android application that goes with g-os. A program of its own talks on the network; this service tells it the state
 * of the computer and obeys the paired devices. Locking the screen stops the extension, so nothing can be done meanwhile.
 */
export class CompanionService implements Service {
  private readonly scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private readonly modal = new ShellModal();
  private readonly input = new RemoteInput();
  private readonly actions: CompanionActions;
  private readonly notices = new CompanionNotices((device, key) => this.server?.tell({ c: 'send', id: device, message: { t: 'notif-dismiss', key } }));
  private readonly online = new Set<string>();
  private server: CompanionProcess | null = null;
  private state: CompanionState | null = null;
  private restarts = 0;

  constructor(private readonly extension: ExtensionInfo, private readonly settings: SettingsService, private readonly media: MediaService,
    private readonly data: PanelDataService, desktop: DesktopToggleService, tools: ScreenToolsService, tiling: TilingService, search: SearchService) {
    this.actions = new CompanionActions(settings, media, data, desktop, tools, tiling, search);
  }

  start(): void {
    const { settings, scope } = this;
    settings.watch([ENABLED], () => this.sync(), scope);
    settings.watch([DEVICES], () => this.server?.tell({ c: 'devices', devices: this.devices }), scope);
    settings.watch([DECK], () => this.send({ t: 'deck', buttons: this.deck }), scope);
    settings.watch([APP_DECKS], () => this.send({ t: 'app-decks', decks: this.appDecks }), scope);
    settings.watch([PAIRING], () => this.askPairing(), scope);
    settings.setBool(PAIRING, false);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.tasks.destroy();
    this.end();
    this.notices.dispose();
    this.input.dispose();
  }

  private get devices() { return readDevices(this.settings.string(DEVICES)); }
  private get appDecks() { return readAppDecks(this.settings.string(APP_DECKS)); }
  private get deck() { return readDeck(this.settings.string(DECK)); }

  private sync(): void {
    if (!this.settings.bool(ENABLED)) return this.end();
    if (this.server) return;
    const folder = `${GLib.get_user_data_dir()}/g-os-2/companion`;
    const downloads = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DOWNLOAD) ?? GLib.get_home_dir();
    try {
      this.server = new CompanionProcess(`${this.extension.path}/companion-server.js`, [folder, downloads, GLib.get_host_name()],
        (event) => this.hear(event), () => this.restart());
      this.server.tell({ c: 'devices', devices: this.devices });
    } catch (error) {
      this.fail(error);
    }
  }

  /** The server has stopped by itself. The devices come back alone once it is there again. */
  private restart(): void {
    this.end();
    const wait = RESTARTS[this.restarts++];
    if (wait === undefined) return this.fail('Le serveur s’est arrêté.');
    console.warn('g-os: companion: the server stopped, started again');
    this.tasks.timeout('restart', wait, () => {
      this.sync();
      this.tasks.timeout('quiet', QUIET, () => { this.restarts = 0; });
    });
  }

  private end(): void {
    this.tasks.cancel('restart');
    this.tasks.cancel('quiet');
    this.modal.close();
    this.leave();
    this.server?.end();
    this.server = null;
  }

  private fail(error: unknown): void {
    console.error('g-os: companion:', error);
    Main.notifyError('Compagnon Android', 'Le serveur n’a pas pu fonctionner. Coupez puis remettez l’option pour réessayer.');
  }

  private send(message: object, id?: string): void {
    if (this.online.size > 0) this.server?.tell({ c: 'send', id, message });
  }

  private leave(): void {
    this.online.clear();
    this.state?.dispose();
    this.state = null;
    this.input.release();
  }

  private hear(event: ServerEvent): void {
    switch (event.e) {
      case 'link': return this.showCode(event.link);
      case 'paired': {
        const device = { ...event.device, name: deviceName(event.device.name) };
        this.settings.setString(DEVICES, JSON.stringify([...this.devices, device]));
        this.modal.close();
        return Main.notify('Compagnon Android', `« ${device.name} » est associé.`);
      }
      case 'online': {
        this.online.add(event.id);
        this.input.prepare();
        this.state ??= new CompanionState(this.settings, this.media, this.data, (message) => this.send(message), (path) => this.server?.tell({ c: 'cover', path }),
          (path, id) => this.server?.tell({ c: 'wallpaper', path, id }));
        this.send(this.state.all(), event.id);
        this.send({ t: 'deck', buttons: this.deck }, event.id);
        return this.send({ t: 'app-decks', decks: this.appDecks }, event.id);
      }
      case 'offline': {
        this.online.delete(event.id);
        if (this.online.size === 0) this.leave();
        return;
      }
      case 'request': {
        const request = readRequest(event.request);
        if (request && this.state) this.obey(request, event.id, this.state);
        return;
      }
      case 'file': return this.notices.received(event.id, this.nameOf(event.id), event.path);
      case 'icon': return this.server?.tell({ c: 'icon', n: event.n, path: this.state ? this.actions.iconFile(event.name, this.state) : '' });
      case 'failed': return console.error('g-os: companion:', event.message);
    }
  }

  private nameOf(id: string): string {
    return this.devices.find((device) => device.id === id)?.name ?? deviceName('');
  }

  private obey(request: Request, device: string, state: CompanionState): void {
    const { input, media } = this;
    switch (request.t) {
      case 'move': return input.move(request.x, request.y);
      case 'scroll': return input.scroll(request.x, request.y, request.end);
      case 'button': return input.button(request.b, request.down);
      case 'text': return input.type(request.s);
      case 'keys': return input.shortcut(request.s);
      case 'media': return media.action(request.a);
      case 'seek': return media.seek(request.s);
      case 'volume': return state.setVolume(request.v);
      case 'mute': return state.toggleMute();
      case 'brightness': return state.setBrightness(request.v);
      case 'run': return this.actions.run(request, state);
      case 'deck': return this.settings.setString(DECK, JSON.stringify(request.buttons));
      case 'app-deck': return this.settings.setString(APP_DECKS, JSON.stringify(withAppDeck(this.appDecks, request)));
      case 'catalog': return this.send(this.actions.catalog(state), device);
      case 'copy': return St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, request.s);
      case 'clip': return St.Clipboard.get_default().get_text(St.ClipboardType.CLIPBOARD, (_clipboard, text) => this.send({ t: 'clip', text: text ?? '' }, device));
      case 'open': return openLocation(request.url);
      case 'notif': return this.notices.show(device, this.nameOf(device), request);
      case 'notif-gone': return this.notices.gone(device, request.key);
    }
  }

  /** The preferences ask for the code by a setting: they are another program. */
  private askPairing(): void {
    if (!this.settings.bool(PAIRING)) return;
    this.settings.setBool(PAIRING, false);
    this.settings.setBool(ENABLED, true);
    this.server?.tell({ c: 'pair', on: true });
  }

  private showCode(link: string): void {
    const code = new QrCode({ width: CODE_SIZE, height: CODE_SIZE, text: link });
    const panel = mountShellView(PairView, { code }).view.node as St.Widget;
    this.modal.open(panel);
    syncGalleryBlur(panel, this.settings);
    // The secret ends with the window that shows it.
    panel.connect('destroy', () => {
      this.tasks.cancel('pairing');
      this.server?.tell({ c: 'pair', on: false });
    });
    this.tasks.timeout('pairing', PAIR_TIME, () => this.modal.close());
  }
}
