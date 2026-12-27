import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, readPicture } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { backdropsPaused, onBackdropsPaused, redrawBackdropsOverAll, setWallpaperMoves } from '../../core/services/backdrop-registry.ts';
import type { GameModeService } from '../../core/services/game-mode-service.ts';
import { PowerSupply } from '../../core/services/power-supply.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { pictureArea, STYLE, type Rect } from '../models/backdrop.ts';
import { hides, livingMap, shownZones, type ShownZone } from '../models/living-picture.ts';
import type { BackdropService } from './backdrop-service.ts';
import { LivingEffect } from './living-effect.ts';

const ENABLED = 'wallpaper-live';
/** The pictures drawn in a second, for each choice of `wallpaper-live-rate`. */
const RATES = [15, 20, 30] as const;
/** How far the picture moves at full strength, as a part of its width. */
const REACH = 0.05;
/** How often the blurs over the wallpaper follow it, in seconds: it moves by less than a point meanwhile, and they cost more than it does. */
const BLUR_PERIOD = 0.1;
/** How long the movement takes to begin, in seconds. */
const RISE = 1.5;
/** What may cover the wallpaper of a screen, or uncover it. */
const WINDOW_CHANGES = ['map', 'destroy', 'minimize', 'unminimize', 'size-changed', 'switch-workspace'];

interface Layer {
  readonly monitor: number;
  readonly actor: Clutter.Actor;
  readonly effect: LivingEffect;
  /** Follows the actor until it is destroyed: GNOME makes another one for each wallpaper. */
  readonly scope: ResourceScope;
  /** Where it moves, in the coordinates of the stage. */
  readonly areas: readonly Rect[];
  readonly color: readonly [number, number, number];
  /** The time of its movement, in seconds: it stops with it. */
  time: number;
  age: number;
  hidden: boolean;
}

/** Makes the vivid parts of the wallpaper flow (`wallpaper-live`), as long as somebody can see it. */
export class LivingWallpaperService implements Service {
  private active: ResourceScope | null = null;
  private readonly scope = new ResourceScope();
  private power: PowerSupply | null = null;
  private layers: Layer[] = [];
  /** Grows with each wallpaper: what was being read for the last one is of no use. */
  private turn = 0;
  private timer = 0;
  private last = 0;
  private sinceBlurs = 0;

  constructor(private readonly settings: SettingsService, private readonly backdrop: BackdropService, private readonly games: GameModeService) {}

  start(): void {
    this.settings.watch([ENABLED], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.end();
  }

  private sync(): void {
    if (!this.settings.bool(ENABLED)) this.end();
    else if (!this.active) this.begin();
  }

  private begin(): void {
    const scope = this.active = new ResourceScope();
    const follow = () => this.follow();
    this.power = new PowerSupply(scope, follow);
    this.settings.watch(['wallpaper-live-strength', 'wallpaper-live-embers'], () => this.style(), scope);
    this.settings.watch(['wallpaper-live-rate'], () => {
      this.pause();
      this.follow();
    }, scope);
    this.settings.watch(['wallpaper-live-battery'], follow, scope);
    scope.add(this.backdrop.watch(() => void this.build()));
    scope.add(onBackdropsPaused(follow));
    scope.add(this.games.light.subscribe(follow));
    for (const signal of ['showing', 'hidden']) scope.connect(Main.overview, signal, follow);
    scope.connect(St.Settings.get(), 'notify::enable-animations', follow);
    scope.connect(global.display, 'restacked', follow);
    scope.connect(global.display, 'in-fullscreen-changed', follow);
    for (const signal of WINDOW_CHANGES) scope.connect(global.window_manager, signal, follow);
    void this.build();
  }

  private end(): void {
    this.turn++;
    this.pause();
    this.active?.dispose();
    this.active = null;
    this.power = null;
    this.clear();
  }

  private clear(): void {
    for (const { scope } of this.layers) scope.dispose();
    this.layers = [];
  }

  /** Prepares the wallpaper of each screen. The old ones move until the new ones are there. */
  private async build(): Promise<void> {
    const turn = ++this.turn;
    const layers = await Promise.all(Main.layoutManager.monitors.map((_monitor, index) => this.layer(index).catch((error: unknown) => {
      console.warn('g-os: living wallpaper:', error);
      return null;
    })));
    if (turn !== this.turn || !this.active) {
      for (const layer of layers) layer?.scope.dispose();
      return;
    }
    this.clear();
    this.layers = layers.filter((layer) => layer !== null && !layer.scope.disposed) as Layer[];
    this.style();
    this.follow();
  }

  /** The movement of the wallpaper of a screen; null when it has no picture, or a picture without anything to move. */
  private async layer(monitor: number): Promise<Layer | null> {
    const shown = await this.backdrop.shownOn(monitor);
    if (!shown?.backdrop.pixels || shown.backdrop.style === STYLE.WALLPAPER) return null;
    const { backdrop, file, actor } = shown;
    const map = livingMap(backdrop.pixels!);
    if (map.zones.length === 0) return null;
    const { x, y, width, height } = backdrop.monitor;
    const whole = pictureArea(backdrop);
    const zones = shownZones(map.zones, { ...whole, x: whole.x - x, y: whole.y - y }, { width, height });
    // As many pixels as the screen shows, and no more than the picture has.
    const scale = global.display.get_monitor_scale(monitor);
    const picture = await readPicture<GdkPixbuf.Pixbuf>(GdkPixbuf, file,
      Math.min(backdrop.size.width, Math.ceil(whole.width * scale)), Math.min(backdrop.size.height, Math.ceil(whole.height * scale)));
    // The wallpaper may have changed while its picture was read: another one is being prepared.
    if ((await this.backdrop.shownOn(monitor))?.actor !== actor) return null;
    const effect = new LivingEffect();
    effect.prepare(texture(picture.read_pixel_bytes(), picture.width, picture.height, picture.rowstride, picture.n_channels === 4),
      texture(new GLib.Bytes(map.bytes), map.width, map.height, map.width * 4, true), zones, whole.width / whole.height);
    const areas = zones.map(({ place }: ShownZone) => ({ ...place, x: place.x + x, y: place.y + y }));
    actor.add_effect(effect);
    const scope = new ResourceScope();
    // An actor drops its effects and its handlers itself when it is destroyed.
    let alive = true;
    const signal = actor.connect('destroy', () => {
      alive = false;
      scope.dispose();
      this.layers = this.layers.filter((layer) => layer.actor !== actor);
    });
    scope.add(() => {
      if (!alive) return;
      actor.disconnect(signal);
      actor.remove_effect(effect);
    });
    return { monitor, actor, effect, scope, areas, color: bright(map.color), time: 0, age: 0, hidden: false };
  }

  private style(): void {
    const reach = REACH * this.settings.int('wallpaper-live-strength') / 100;
    for (const { effect, color } of this.layers) effect.look({ reach, embers: this.settings.bool('wallpaper-live-embers'), color });
  }

  /** Moves or stops, after anything that may change whether the wallpaper is seen. */
  private follow(): void {
    for (const layer of this.layers) layer.hidden = isHidden(layer.monitor);
    const wanted = !backdropsPaused() && !this.games.light.get() && !Main.overview.visible && St.Settings.get().enable_animations
      && (!this.power?.onBattery || this.settings.bool('wallpaper-live-battery')) && this.layers.some(({ hidden }) => !hidden);
    if (!wanted) {
      this.pause();
      return;
    }
    if (this.timer) return;
    setWallpaperMoves(true);
    this.last = GLib.get_monotonic_time();
    const rate = RATES[this.settings.int('wallpaper-live-rate')] ?? RATES[1];
    this.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.floor(1000 / rate), () => {
      this.step();
      return GLib.SOURCE_CONTINUE;
    });
  }

  private pause(): void {
    if (this.timer) GLib.source_remove(this.timer);
    this.timer = 0;
    setWallpaperMoves(false);
  }

  private step(): void {
    const now = GLib.get_monotonic_time();
    // After a pause of the computer, the movement goes on from where it was.
    const passed = Math.min(0.1, (now - this.last) / 1e6);
    this.last = now;
    this.sinceBlurs += passed;
    const moved: Rect[] = [];
    for (const layer of this.layers) {
      if (layer.hidden || !layer.effect.painted || !layer.actor.mapped) continue;
      layer.time += passed * this.settings.int('wallpaper-live-speed') / 50;
      layer.age += passed;
      layer.effect.go(layer.time, Math.min(1, layer.age / RISE));
      moved.push(...layer.areas);
    }
    // In the same frame as the wallpaper: by themselves, the blurs would ask for frames of their own.
    if (moved.length === 0 || this.sinceBlurs < BLUR_PERIOD - 0.01) return;
    this.sinceBlurs = 0;
    redrawBackdropsOverAll(moved, () => true);
  }
}

function texture(bytes: GLib.Bytes, width: number, height: number, rowstride: number, alpha: boolean): Cogl.Texture {
  const content = St.ImageContent.new_with_preferred_size(width, height) as St.ImageContent;
  content.set_bytes(global.stage.get_context().get_backend().get_cogl_context(), bytes,
    alpha ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888, width, height, rowstride);
  return (content as any).get_texture();
}

/** An ember has the colour of the picture, as bright as it can be. */
function bright(color: readonly [number, number, number]): readonly [number, number, number] {
  const most = Math.max(...color, 1);
  return color.map((value) => value / most) as unknown as readonly [number, number, number];
}

/** Whether a window covers the wallpaper of a screen. */
function isHidden(monitor: number): boolean {
  const workspace = global.workspace_manager.get_active_workspace();
  const workArea = Main.layoutManager.getWorkAreaForMonitor(monitor);
  return global.get_window_actors().some(({ meta_window: window }) => window && !window.minimized && window.get_monitor() === monitor
    && window.located_on_workspace(workspace) && (window.fullscreen || hides(window.get_frame_rect(), workArea)));
}
