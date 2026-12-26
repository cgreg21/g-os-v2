import { ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { connectorOf } from '../../brightness/models/ddc.ts';
import { namesIn } from '../../common/services/names-in.ts';
import { currentLogicalMonitor, currentMode, monitorsPayload, type MonitorsState } from '../../core/models/monitors-config.ts';
import { applyMonitors, readMonitors, TEMPORARY } from '../../core/services/display-config.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { readText } from '../../widget-details/services/read-text.ts';
import { transformFor, uprightSide } from '../models/orientation.ts';
import { OrientationSensor } from './orientation-sensor.ts';

/** The computer stays in its new position this long before its screen turns, in ms. */
const SETTLE = 300;
/** Where the kernel lists the screens, as "card1-eDP-1". */
const SCREENS = '/sys/class/drm';

/**
 * "Rotation automatique" (`auto-rotate`): the built-in screen follows the motion sensor. GNOME does it itself, but only on
 * computers that say when they are used as a tablet; there, it is left to it.
 */
export class AutoRotationService implements Service {
  private scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private readonly monitors = global.backend.get_monitor_manager() as any;
  private readonly possible = signal(false);
  private sensor: OrientationSensor | null = null;
  private turning = false;
  /** Something changed during a turn: look again after it. */
  private again = false;
  /** Whether g-os can turn a screen of this computer. */
  readonly available: ReadonlySignal<boolean> = this.possible;

  constructor(private readonly settings: SettingsService) {}

  get enabled(): boolean { return this.settings.bool('auto-rotate'); }
  set enabled(enabled: boolean) { this.settings.setBool('auto-rotate', enabled); }

  start(): void {
    this.sensor = new OrientationSensor(() => this.sync());
    this.settings.watch(['auto-rotate', 'auto-rotate-correction'], () => this.sync(), this.scope);
    this.scope.connect(this.monitors, 'monitors-changed', () => this.sync());
    this.scope.connect(this.monitors, 'notify::panel-orientation-managed', () => this.sync());
    this.sync();
  }

  /** The screen stays as it is: the session may only be locked. */
  stop(): void {
    this.tasks.cancelAll();
    this.scope.dispose();
    this.scope = new ResourceScope();
    this.sensor?.destroy();
    this.sensor = null;
    this.possible.set(false);
  }

  /** The connector of the built-in screen, when it is on. */
  private get connector(): string | null {
    const screens = this.monitors.get_logical_monitors().flatMap((logical: any) => logical.get_monitors());
    return screens.find((screen: any) => screen.is_active() && screen.is_builtin())?.get_connector() ?? null;
  }

  private sync(): void {
    const { sensor } = this;
    if (!sensor) return;
    const possible = sensor.present && !this.monitors.get_panel_orientation_managed() && this.connector !== null;
    this.possible.set(possible);
    const active = possible && this.enabled;
    sensor.claim(active);
    if (active) this.tasks.timeout('turn', SETTLE, () => void this.turn(sensor));
    else this.tasks.cancel('turn');
  }

  private async turn(sensor: OrientationSensor): Promise<void> {
    if (this.turning) {
      this.again = true;
      return;
    }
    this.turning = true;
    try {
      const { connector } = this;
      const state = await readMonitors();
      const logical = connector && currentLogicalMonitor(state, connector);
      const transform = connector && transformFor(sensor.side, uprightOf(connector, state), this.settings.int('auto-rotate-correction'));
      // Another screen showing the same picture would turn too.
      if (this.sensor !== sensor || !this.enabled || !logical || logical[5].length > 1 || transform === null || logical[3] === transform) return;
      const payload = monitorsPayload(state, (one) => one === logical ? { transform: transform as number } : {});
      if (payload) await applyMonitors(payload, TEMPORARY);
    } catch (error) {
      console.warn('G-OS : rotation de l’écran impossible', error);
    } finally {
      this.turning = false;
      if (this.again) {
        this.again = false;
        this.sync();
      }
    }
  }
}

/** The side of the built-in panel that is up when the computer is used the usual way. */
function uprightOf(connector: string, state: MonitorsState): number {
  const [, width, height] = currentMode(state, connector) ?? ['', 0, 0];
  return uprightSide(connector, readText('/proc/cmdline'), nativeMode(connector), { width, height });
}

/** The first mode that the kernel knows for a screen, as "1200x1920": Mutter gives it already turned. */
function nativeMode(connector: string): string {
  const screen = namesIn(SCREENS).find((name) => connectorOf(name) === connector);
  return screen ? readText(`${SCREENS}/${screen}/modes`) : '';
}
