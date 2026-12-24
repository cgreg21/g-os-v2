import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { busOf, CableBacklight, screenTool } from './cable-backlight.ts';

/** A screen that has just been plugged in or woken up does not always answer at once. */
const TRIES = 3;
const PAUSE = 4000;

/** A screen on its connector: another one plugged in there is not the same. */
const keyOf = (monitor: Meta.Monitor): string =>
  [monitor.get_connector(), monitor.get_vendor(), monitor.get_product(), monitor.get_serial()].join('|');

/**
 * "Luminosité des écrans externes": GNOME only knows the backlight of the built-in screen. This gives one to the
 * external screens, so that everything GNOME does with it follows: keys, bubbles, sliders, the brightness of each
 * screen kept from one time to the next, and what g-os adds.
 */
export class ExternalBrightnessService implements Service {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private readonly injections = new InjectionManager();
  private readonly backlights = new Map<string, CableBacklight>();
  private search = new Gio.Cancellable();

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    const { backlights } = this;
    this.injections.overrideMethod(Meta.Monitor.prototype as any, 'get_backlight', (original: any) => function (this: Meta.Monitor) {
      return original.call(this) ?? backlights.get(keyOf(this)) ?? null;
    } as any);
    this.scope.connect(global.backend.get_monitor_manager(), 'monitors-changed', () => this.sync());
    this.settings.watch(['external-brightness'], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.search.cancel();
    this.tasks.destroy();
    this.keep([]);
    this.injections.clear();
  }

  private sync(): void {
    this.search.cancel();
    this.tasks.cancelAll();
    this.search = new Gio.Cancellable();
    const tool = this.settings.bool('external-brightness') ? screenTool() : null;
    const screens = tool ? this.externalScreens() : [];
    this.keep(screens.map(keyOf));
    for (const screen of screens) if (!screen.get_backlight()) void this.find(tool!, screen.get_connector(), keyOf(screen), this.search);
  }

  private externalScreens(): Meta.Monitor[] {
    return (global.backend.get_monitor_manager() as any).get_logical_monitors()
      .flatMap((logical: any) => logical.get_monitors())
      .filter((monitor: any) => monitor.is_active() && !monitor.is_builtin());
  }

  /** Forgets the screens that are gone. */
  private keep(keys: readonly string[]): void {
    const gone = [...this.backlights.keys()].filter((key) => !keys.includes(key));
    for (const key of gone) this.backlights.delete(key);
    if (gone.length > 0) this.tellGnome();
  }

  private async find(tool: string, connector: string, key: string, search: Gio.Cancellable, tried = 1): Promise<void> {
    try {
      const bus = busOf(connector);
      if (!bus) return;
      const backlight = await CableBacklight.read(tool, bus, search);
      if (search.is_cancelled()) return;
      this.backlights.set(key, backlight);
      this.tellGnome();
    } catch (error) {
      if (search.is_cancelled()) return;
      if (tried < TRIES) this.tasks.timeout(key, PAUSE, () => void this.find(tool, connector, key, search, tried + 1));
      else console.warn(`G-OS : la luminosité de l’écran ${connector} ne se règle pas`, error);
    }
  }

  /** GNOME looks for the backlights when the screens change. */
  private tellGnome(): void {
    (Main as any).brightnessManager?._monitorsChanged();
  }
}
