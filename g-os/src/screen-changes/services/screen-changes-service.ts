import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import Mtk from 'gi://Mtk';
import St from 'gi://St';
import System from 'system';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { animationsEnabled, createTaskScheduler } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { readMonitors } from '../../core/services/display-config.ts';
import { createScreenCover } from '../components/screen-cover.ts';
import { centered, coverScale, quarterTurns, transformsOf, type Size } from '../models/screen-motion.ts';

/** How long a screen takes to turn, and to show anything else that is new, in ms. */
const TURN = 450;
const FADE = 300;
/** The picture of before stays at least this long, in ms: windows take their new places behind it. */
const HOLD = 200;
/** Then until the Shell has made its bars and its desktop again: it is on time `CALM` times in a row, `STEP` ms apart. */
const STEP = 16;
const LATE = 14;
const CALM = 5;
/** Screens are never covered longer than this before they move, then while they do, whatever happens. */
const LIMIT = 3000;
/** A screen that has just been plugged in comes from a little closer. */
const CLOSER = 1.06;

/** A screen as it was: its place and its picture. */
interface Picture extends Size {
  readonly content: Clutter.Content;
}

interface Covered {
  readonly parts: ReturnType<typeof createScreenCover>;
  readonly index: number;
  readonly size: Size;
  /** Null for a screen that was not there. */
  readonly before: Picture | null;
  readonly connector: string;
  angle: number;
}

/**
 * Shows what happens to the screens: one that turns is seen turning, the others go from their old picture to the new one,
 * and a new one appears. Without it, they go black, or their bars and wallpapers leave and come back in pieces.
 */
export class ScreenChangesService implements Service {
  private scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private readonly monitors = global.backend.get_monitor_manager();
  private pictures: Map<string, Picture> | null = null;
  private covered: Covered[] = [];
  /** How each screen is turned. Mutter only tells it on the bus. */
  private transforms = new Map<string, number>();

  start(): void {
    this.scope.connect(this.monitors, 'monitors-changing', () => this.keepPictures());
    // The one of the Shell: it knows the new places then, and nothing has been drawn yet.
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => this.cover());
    void this.readTransforms();
  }

  stop(): void {
    this.end();
    this.pictures = null;
    this.scope.dispose();
    this.scope = new ResourceScope();
  }

  /** The screens are about to change, and still are as before. */
  private keepPictures(): void {
    this.pictures = null;
    if (!animationsEnabled() || (Main.sessionMode as any).isLocked || (Main.layoutManager as any)._startingUp) return;
    const pictures = new Map<string, Picture>();
    for (const logical of this.monitors.get_logical_monitors() ?? []) {
      const index = logical.get_number();
      const content = takePicture(index);
      const { width, height } = Main.layoutManager.monitors[index] ?? { width: 0, height: 0 };
      if (content) for (const connector of connectorsOf(logical)) pictures.set(connector, { content, width, height });
    }
    this.pictures = pictures;
  }

  /** The screens have changed: each one is hidden by its old picture, as it was for who looks at it. */
  private cover(): void {
    const { pictures } = this;
    this.pictures = null;
    this.end();
    const reading = this.readTransforms();
    if (!pictures?.size) return;
    for (const logical of this.monitors.get_logical_monitors() ?? []) {
      const index = logical.get_number();
      const monitor = Main.layoutManager.monitors[index];
      const connectors = connectorsOf(logical);
      if (!monitor || !connectors[0]) continue;
      const connector = connectors.find((name) => pictures.has(name)) ?? connectors[0];
      const before = pictures.get(connector) ?? null;
      const { x, y, width, height } = monitor;
      const screen: Covered = { parts: createScreenCover(), index, size: { width, height }, before, connector, angle: 0 };
      const { cover, frame, before: old } = screen.parts;
      cover.set_position(x, y);
      cover.set_size(width, height);
      frame.set_pivot_point(0.5, 0.5);
      if (before) {
        show(old, before.content, before);
        // Which way it has turned is known a moment later. Until then, better nothing than a picture on its side.
        frame.visible = !onItsSide(before, screen.size);
      }
      place(screen);
      global.stage.add_child(cover);
      this.covered.push(screen);
    }
    this.tasks.timeout('limit', LIMIT, () => this.end());
    this.tasks.timeout('play', HOLD, () => this.playWhenCalm());
    const { covered } = this;
    void reading.then((turns) => {
      if (this.covered !== covered) return;
      for (const screen of covered) {
        screen.angle = 90 * (turns.get(screen.connector) ?? 0);
        place(screen);
        screen.parts.frame.show();
      }
    });
  }

  /** Reads how the screens are turned; gives the quarter turns that each one has made since the last time. */
  private async readTransforms(): Promise<Map<string, number>> {
    try {
      const transforms = transformsOf(await readMonitors());
      const turns = new Map([...transforms].map(([connector, transform]) =>
        [connector, quarterTurns(this.transforms.get(connector) ?? transform, transform)]));
      this.transforms = transforms;
      return turns;
    } catch (error) {
      console.warn('G-OS : sens des écrans illisible', error);
      return new Map();
    }
  }

  /** A busy Shell would show the movement in jerks. */
  private playWhenCalm(calm = 0): void {
    const asked = GLib.get_monotonic_time() / 1000;
    this.tasks.timeout('play', STEP, () => {
      const late = GLib.get_monotonic_time() / 1000 - asked - STEP;
      if (late > LATE) this.playWhenCalm();
      else if (calm + 1 < CALM) this.playWhenCalm(calm + 1);
      else {
        // The bars and widgets of before are collected now, behind a still picture, rather than during the movement.
        System.gc();
        this.play();
      }
    });
  }

  private play(): void {
    this.tasks.timeout('limit', LIMIT * St.Settings.get().slow_down_factor, () => this.end());
    const { covered } = this;
    // The pictures are taken during these calls: the covers are never seen missing.
    for (const { parts } of covered) parts.cover.hide();
    const contents = covered.map(({ index }) => takePicture(index));
    for (const { parts } of covered) parts.cover.show();
    let left = covered.length;
    const done = () => {
      left -= 1;
      if (left === 0 && this.covered === covered) this.end();
    };
    covered.forEach((screen, index) => {
      const content = contents[index];
      if (content) show(screen.parts.after, content, screen.size);
      move(screen, done);
    });
    // Nothing is seen of what is under the covers: it is not painted.
    Main.uiGroup.opacity = 0;
  }

  private end(): void {
    const { covered } = this;
    this.covered = [];
    this.tasks.cancelAll();
    if (!covered.length) return;
    Main.uiGroup.opacity = 255;
    for (const { parts } of covered) parts.cover.destroy();
  }
}

const connectorsOf = (logical: Meta.LogicalMonitor): string[] => logical.get_monitors().map((monitor) => monitor.get_connector());

/** Whether a screen that was lying is now standing, or the other way. */
const onItsSide = (before: Size, after: Size): boolean => before.width > before.height !== after.width > after.height;

/** What a screen shows, without the pointer, or null. */
function takePicture(index: number): Clutter.Content | null {
  const monitor = Main.layoutManager.monitors[index];
  if (!monitor) return null;
  const { x, y, width, height } = monitor;
  try {
    return (global.stage as Clutter.Stage).paint_to_content(new Mtk.Rectangle({ x, y, width, height }), global.display.get_monitor_scale(index),
      null, Clutter.PaintFlag.NO_CURSORS);
  } catch (error) {
    console.warn('G-OS : image de l’écran impossible', error);
    return null;
  }
}

function show(actor: St.Widget, content: Clutter.Content, { width, height }: Size): void {
  actor.set_content(content);
  actor.set_size(width, height);
  actor.set_pivot_point(0.5, 0.5);
}

/** Puts the old picture of a screen where it was, for who looks at the screen: turned back, or resized if only its scale changed. */
function place({ parts: { frame, before: old }, before, size, angle }: Covered): void {
  // A frame on its side has the size of the old picture, and so fills the screen.
  const inside = before && angle % 180 ? before : size;
  const { x, y } = centered(inside, size);
  frame.set_position(x, y);
  frame.set_size(inside.width, inside.height);
  frame.rotation_angle_z = angle;
  if (!before) return;
  const [at, scale] = [centered(before, inside), coverScale(before, inside)];
  old.set_position(at.x, at.y);
  old.set_scale(scale, scale);
}

/** Goes from the old picture to the new one, and to the new position. */
function move({ parts: { frame, before: old, after }, before, size, angle }: Covered, done: () => void): void {
  const timing = { duration: angle ? TURN : FADE, mode: angle ? Clutter.AnimationMode.EASE_IN_OUT_CUBIC : Clutter.AnimationMode.EASE_OUT_QUAD };
  const inside = { width: frame.width, height: frame.height };
  const start = centered(size, inside);
  const scale = before ? coverScale(size, inside) : CLOSER;
  after.set_position(start.x, start.y);
  after.set_scale(scale, scale);
  if (before) {
    const [at, larger] = [centered(before, size), coverScale(before, size)];
    ease(old, { ...timing, x: at.x, y: at.y, scaleX: larger, scaleY: larger });
  }
  // The end is the one of the new picture, which always appears: the frame may have nothing to do.
  ease(after, { ...timing, x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 255, onStopped: done });
  ease(frame, { ...timing, x: 0, y: 0, width: size.width, height: size.height, rotationAngleZ: 0 });
}

const ease = (actor: St.Widget, to: object): void => (actor as any).ease(to);
