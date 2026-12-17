import GnomeDesktop from 'gi://GnomeDesktop?version=4.0';
import type { Service } from '../../app/service.ts';

/**
 * The GNOME wall clocks shared by the panel clock and the widgets: `full` follows the GNOME clock settings
 * (date, seconds…), `time` shows the time only.
 */
export class ClockService implements Service {
  full: GnomeDesktop.WallClock | undefined;
  time: GnomeDesktop.WallClock | undefined;

  start(): void {
    this.full = new GnomeDesktop.WallClock();
    this.time = new GnomeDesktop.WallClock({ time_only: true });
  }

  stop(): void {
    this.full?.run_dispose();
    this.time?.run_dispose();
    this.full = undefined;
    this.time = undefined;
  }
}
