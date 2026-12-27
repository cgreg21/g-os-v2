import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';
import { PowerDevices, ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import { CONCENTRATION } from '../../concentration/models/concentration.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import type { MediaService } from '../../media/services/media-service.ts';
import type { PanelDataService } from '../../panel/services/panel-data-service.ts';
import { followSystem } from './companion-system.ts';
import { CompanionWallpaper } from './companion-wallpaper.ts';

const BATTERY = 2;
const CHARGED = [1, 4];
/** Between two windows, nothing has the focus for a moment. */
const FOCUS_SETTLE = 200;

type Section = 'audio' | 'screen' | 'power' | 'system' | 'media' | 'active' | 'wallpaper' | 'focus';

/** The state of the computer as the application shows it. It is only followed while a device is there, and only what changes is sent. */
export class CompanionState {
  private readonly scope = new ResourceScope();
  private readonly sent = new Map<Section, string>();
  private readonly desktop = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
  private readonly mixer = Volume.getMixerControl();
  private readonly power = new PowerDevices(Gio);
  private readonly tracker = Shell.WindowTracker.get_default();
  private readonly tasks = createTaskScheduler();
  private sink: any = null;
  private sinkScope = new ResourceScope();
  private cover = '';
  private covers = 0;
  private track = 0;

  constructor(private readonly settings: SettingsService, private readonly media: MediaService, data: PanelDataService,
    private readonly send: (message: object) => void, private readonly setCover: (path: string) => void, setWallpaper: (path: string, id: string) => void) {
    const { scope } = this;
    this.listen(this.mixer, 'default-sink-changed', () => this.followSink());
    scope.add(() => this.sinkScope.dispose());
    this.followSink();
    if (this.brightness) this.listen(this.brightness, 'changed', () => this.showScreen());
    this.showScreen();
    scope.add(() => this.power.dispose());
    this.power.connect('changed', () => this.showPower());
    this.showPower();
    followSystem(data.data, (values) => this.show('system', values), scope);
    scope.add(() => this.tasks.destroy());
    this.listen(this.tracker, 'notify::focus-app', () => this.tasks.timeout('focus', FOCUS_SETTLE, () => this.showFocus()));
    this.showFocus();
    scope.add(media.retain());
    scope.add(media.subscribe(() => this.showMedia()));
    this.showMedia();
    this.listen(this.desktop, 'changed::color-scheme', () => this.showActive());
    settings.watch([CONCENTRATION], () => this.showActive(), scope);
    this.showActive();
    const wallpaper = new CompanionWallpaper((path, id) => {
      // The server knows the picture before the devices ask for it.
      setWallpaper(path, id);
      this.show('wallpaper', { id });
    });
    scope.add(() => wallpaper.dispose());
  }

  dispose(): void {
    this.scope.dispose();
  }

  /** Everything, for a device that arrives. */
  all(): object {
    return { t: 'state', ...Object.fromEntries([...this.sent].map(([section, text]) => [section, JSON.parse(text)])) };
  }

  setVolume(value: number): void {
    if (!this.sink) return;
    this.sink.set_volume(Math.round(value * this.mixer.get_vol_max_norm()));
    if (this.sink.is_muted && value > 0) this.sink.change_is_muted(false);
    this.sink.push_volume();
  }

  turnVolume(step: number): void {
    if (this.sink) this.setVolume(Math.max(0, Math.min(1, this.sink.volume / this.mixer.get_vol_max_norm() + step)));
  }

  toggleMute(): void {
    this.sink?.change_is_muted(!this.sink.is_muted);
  }

  setBrightness(value: number): void {
    // Never black: the application may be the only light left.
    if (this.brightness?.globalScale) this.brightness.globalScale.value = Math.max(0.02, value);
  }

  toggleDark(): void {
    this.desktop.set_string('color-scheme', this.dark ? 'default' : 'prefer-dark');
  }

  toggleConcentration(): void {
    this.settings.setBool(CONCENTRATION, !this.settings.bool(CONCENTRATION));
  }

  private get brightness(): any { return (Main as any).brightnessManager; }
  private get dark(): boolean { return this.desktop.get_string('color-scheme') === 'prefer-dark'; }

  /** These objects have no `destroy` signal, which `ResourceScope.connect` waits for. */
  private listen(object: any, name: string, callback: () => void, scope = this.scope): void {
    const id = object.connect(name, callback);
    scope.add(() => object.disconnect(id));
  }

  private show(section: Section, value: object | null): void {
    const text = JSON.stringify(value);
    if (this.sent.get(section) === text) return;
    this.sent.set(section, text);
    this.send({ t: 'state', [section]: value });
  }

  private followSink(): void {
    this.sinkScope.dispose();
    this.sinkScope = new ResourceScope();
    this.sink = this.mixer.get_default_sink();
    if (this.sink) for (const name of ['notify::volume', 'notify::is-muted']) this.listen(this.sink, name, () => this.showAudio(), this.sinkScope);
    this.showAudio();
    this.showActive();
  }

  private showAudio(): void {
    const { sink } = this;
    this.show('audio', sink && { volume: Math.round(sink.volume / this.mixer.get_vol_max_norm() * 100) / 100, muted: sink.is_muted });
    this.showActive();
  }

  private showScreen(): void {
    const scale = this.brightness?.globalScale;
    this.show('screen', scale ? { brightness: Math.round(scale.value * 100) / 100 } : null);
  }

  private showPower(): void {
    const battery = this.power.list.find((device) => device.kind === BATTERY && device.power_supply && device.is_present);
    this.show('power', battery ? { percent: Math.round(battery.percentage), charging: CHARGED.includes(battery.state) } : null);
  }

  /** The application in use, so that the device shows its deck. A window without an application file has none. */
  private showFocus(): void {
    const app = this.tracker.focus_app as Shell.App | null;
    const id = app?.get_id() ?? '';
    this.show('focus', app && id.endsWith('.desktop') ? { id, title: app.get_name() } : null);
  }

  /** The deck lights the buttons of what is on. */
  private showActive(): void {
    this.show('active', [
      ...(this.dark ? ['mode:dark'] : []), ...(this.settings.bool(CONCENTRATION) ? ['mode:concentration'] : []),
      ...(this.sink?.is_muted ? ['audio:mute'] : []), ...(this.media.state().playing ? ['media:playPause'] : []),
    ]);
  }

  private showMedia(): void {
    const { player, title, artist, identity, cover, playing, canPrevious, canNext, canSeek, length } = this.media.state();
    this.showActive();
    if (cover !== this.cover) {
      this.cover = cover;
      this.covers += 1;
      this.setCover(cover.startsWith('file://') ? Gio.File.new_for_uri(cover).get_path() ?? '' : cover.startsWith('/') ? cover : '');
    }
    if (!player) return this.show('media', null);
    const media = { title, artist, player: identity, playing, canPrevious, canNext, canSeek, length, cover: cover ? this.covers : 0 };
    const track = ++this.track;
    void this.media.position().then((position) => {
      if (track === this.track && !this.scope.disposed) this.show('media', { ...media, position: position === null ? null : Math.round(position) });
    });
  }
}
