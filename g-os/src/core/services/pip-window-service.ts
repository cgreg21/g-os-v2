import Meta from 'gi://Meta';
import { ResourceScope, connectGObjectSignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { PIP_CORNERS, isFirefoxPipWindow, pipCornerPosition, type PipCorner, type PipLook } from '../models/pip-window.ts';
import { PipDecoration } from '../models/pip-decoration.ts';
import type { SettingsService } from './settings-service.ts';

interface Tracked {
  readonly scope: ResourceScope;
  decoration: PipDecoration | null;
  /** True once the window has been moved to its default corner; it is placed only once. */
  placed: boolean;
  /** The actor whose `first-frame` is watched; `first-frame` exists only on the actor, not on the window. */
  watchedActor: Meta.WindowActor | null;
}

const LOOK_KEYS = ['firefox-pip-shadow', 'firefox-pip-shadow-strength', 'firefox-pip-round-corners', 'firefox-pip-corner-radius'];

/**
 * Firefox Picture-in-Picture windows: kept above the others, with optional rounded corners and drop shadow.
 * Every change is undone when its option or g-os is turned off.
 */
export class PipWindowService implements Service {
  private scope = new ResourceScope();
  private tracked = new Map<Meta.Window, Tracked>();
  private raised = new Set<Meta.Window>();

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch(['firefox-pip-above', 'firefox-pip-corner', ...LOOK_KEYS], () => this.refresh(), this.scope);
    connectGObjectSignal(global.display, 'window-created', (_display: unknown, window: unknown) => {
      this.track(window as Meta.Window);
    }, this.scope);
    connectGObjectSignal(global.display, 'restacked', () => this.refresh(), this.scope);
    for (const actor of global.get_window_actors()) {
      const window = actor.get_meta_window();
      if (window) this.track(window);
    }
  }

  stop(): void {
    this.scope.dispose();
    this.scope = new ResourceScope();
    for (const window of [...this.tracked.keys()]) this.untrack(window);
  }

  private look(): PipLook {
    return {
      shadow: this.settings.bool('firefox-pip-shadow'),
      shadowStrength: this.settings.int('firefox-pip-shadow-strength'),
      roundCorners: this.settings.bool('firefox-pip-round-corners'),
      radius: this.settings.int('firefox-pip-corner-radius'),
    };
  }

  private refresh(): void {
    for (const window of [...this.tracked.keys()]) this.apply(window);
  }

  private track(window: Meta.Window): void {
    if (this.tracked.has(window)) return;
    const scope = new ResourceScope();
    this.tracked.set(window, { scope, decoration: null, placed: false, watchedActor: null });
    connectGObjectSignal(window, 'notify::title', () => this.apply(window), scope);
    connectGObjectSignal(window, 'unmanaging', () => this.untrack(window), scope);
    this.apply(window);
  }

  private untrack(window: Meta.Window): void {
    const entry = this.tracked.get(window);
    if (!entry) return;
    entry.decoration?.destroy();
    entry.scope.dispose();
    this.tracked.delete(window);
    if (this.raised.delete(window)) this.lower(window);
  }

  private apply(window: Meta.Window): void {
    const entry = this.tracked.get(window);
    if (!entry) return;
    const matches = isFirefoxPipWindow(window.get_wm_class(), window.get_title());
    const above = this.settings.bool('firefox-pip-above');
    if (matches && above && !window.is_above()) {
      window.make_above();
      this.raised.add(window);
    } else if (this.raised.has(window) && (!matches || !above)) {
      this.lower(window);
      this.raised.delete(window);
    }

    const look = this.look();
    const actor = window.get_compositor_private() as Meta.WindowActor | null;
    // The window actor only exists once the window has been mapped; re-apply once it has painted its first frame.
    if (actor && entry.watchedActor !== actor) {
      entry.watchedActor = actor;
      connectGObjectSignal(actor, 'first-frame', () => this.apply(window), entry.scope);
    }
    // Placed after the first frame, so mutter's own placement at map time does not override it.
    if (matches && actor && !entry.placed) {
      entry.placed = this.placeInCorner(window, this.cornerSetting());
    }
    if (matches && (look.shadow || look.roundCorners) && actor) {
      entry.decoration ??= new PipDecoration(actor, window);
      entry.decoration.update(look);
    } else {
      entry.decoration?.destroy();
      entry.decoration = null;
    }
  }

  private cornerSetting(): PipCorner {
    return PIP_CORNERS[this.settings.int('firefox-pip-corner')] ?? 'none';
  }

  /** Moves the window to the chosen corner of its monitor's work area. True when the window was placed. */
  private placeInCorner(window: Meta.Window, corner: PipCorner): boolean {
    if (corner === 'none') return false;
    const frame = window.get_frame_rect();
    const area = window.get_work_area_current_monitor();
    const position = pipCornerPosition(corner, area, frame);
    if (!position) return false;
    try {
      window.move_frame(true, position.x, position.y);
    } catch {
      // The window may have gone or refuse to move; it is not retried.
    }
    return true;
  }

  private lower(window: Meta.Window): void {
    try {
      window.unmake_above();
    } catch {
      // The window may already be gone; nothing left to restore.
    }
  }
}
