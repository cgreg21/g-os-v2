import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { brightnessIn, connectorOf } from '../models/ddc.ts';
import { runProgram } from 'gnome-extension-framework/runtime';

const SCREENS = '/sys/class/drm';
/** The number of the brightness among the settings of a screen (MCCS standard). */
const BRIGHTNESS = '10';

/** ddcutil, which talks to screens through their cable (DDC/CI); null when it is not installed. */
export const screenTool = (): string | null => GLib.find_program_in_path('ddcutil');

function namesIn(folder: string): string[] {
  const names: string[] = [];
  const content = GLib.Dir.open(folder, 0);
  for (let name = content.read_name(); name; name = content.read_name()) names.push(name);
  content.close();
  return names;
}

/** The number of the I2C bus in the cable of a connected screen. */
export function busOf(connector: string): string | null {
  for (const name of namesIn(SCREENS).filter((one) => connectorOf(one) === connector)) {
    const folder = `${SCREENS}/${name}`;
    const [, status] = GLib.file_get_contents(`${folder}/status`);
    if (new TextDecoder().decode(status).trim() !== 'connected') continue;
    // DisplayPort has its own bus; the other cables point to one of the graphics card.
    const bus = namesIn(folder).find((one) => /^i2c-\d+$/.test(one))
      ?? (GLib.file_test(`${folder}/ddc`, GLib.FileTest.IS_SYMLINK) ? GLib.file_read_link(`${folder}/ddc`) : '');
    return /i2c-(\d+)$/.exec(bus)?.[1] ?? null;
  }
  return null;
}

/** The backlight of an external screen, set through its cable. It has what GNOME uses of a `Meta.Backlight`. */
export class CableBacklight {
  readonly brightnessMin = 0;
  private sent: number;
  private sending = false;

  constructor(private readonly tool: string, private readonly bus: string, private value: number, readonly brightnessMax: number) {
    this.sent = value;
  }

  /** Asks the screen for its brightness. Fails when it does not answer. */
  static async read(tool: string, bus: string, cancellable: Gio.Cancellable): Promise<CableBacklight> {
    const answer = await runProgram(Gio, [tool, 'getvcp', BRIGHTNESS, '--terse', '--bus', bus], cancellable);
    const brightness = brightnessIn(answer);
    if (!brightness) throw new Error(answer.trim() || 'pas de réponse');
    return new CableBacklight(tool, bus, brightness.value, brightness.maximum);
  }

  get brightness(): number { return this.value; }

  set brightness(wanted: number) {
    this.value = Math.round(wanted);
    // GNOME dims the screens just before they sleep, and an external one may still be asleep when it has to be bright again.
    if (!(Main as any).brightnessManager.dimming) void this.send();
  }

  /** GNOME follows here what changes the backlight without it: nothing does. */
  connectObject(): void {}

  /** One order at a time: a screen takes a while to obey, and only the last value matters. */
  private async send(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    while (this.sent !== this.value) {
      this.sent = this.value;
      await runProgram(Gio, [this.tool, 'setvcp', BRIGHTNESS, String(this.sent), '--bus', this.bus])
        .catch((error) => console.warn('G-OS : l’écran externe n’a pas changé de luminosité', error));
    }
    this.sending = false;
  }
}
