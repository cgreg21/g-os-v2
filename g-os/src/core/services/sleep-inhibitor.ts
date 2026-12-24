import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { gioCall } from 'gnome-extension-framework/runtime';

const NAME = 'org.gnome.SessionManager';
const PATH = '/org/gnome/SessionManager';
/** Suspend (4) and idle (8), but neither logout nor user switching. */
const FLAGS = 4 | 8;

const ask = (method: string, parameters: GLib.Variant): Promise<GLib.Variant> => gioCall<GLib.Variant>(
  (done) => Gio.DBus.session.call(NAME, PATH, NAME, method, parameters, null, Gio.DBusCallFlags.NONE, -1, null, done),
  (connection, result) => connection.call_finish(result));

/** Keeps the session awake, as long as it is held. */
export class SleepInhibitor {
  /** What GNOME gave for the request in force. */
  private cookie: number | null = null;
  /** Tells an answer to a request that was given up meanwhile. */
  private request = 0;

  constructor(private readonly releaseFailed: (error: unknown) => void) {}

  get held(): boolean {
    return this.cookie !== null;
  }

  /** Resolves to false if it was released, or held again, before GNOME answered. */
  async hold(reason: string): Promise<boolean> {
    this.release();
    const request = this.request;
    try {
      const [cookie] = (await ask('Inhibit', new GLib.Variant('(susu)', ['G-OS', 0, reason, FLAGS]))).deepUnpack() as [number];
      if (request === this.request) this.cookie = cookie;
      else this.uninhibit(cookie);
    } catch (error) {
      if (request === this.request) throw error;
    }
    return request === this.request;
  }

  release(): void {
    this.request += 1;
    if (this.cookie !== null) this.uninhibit(this.cookie);
    this.cookie = null;
  }

  private uninhibit(cookie: number): void {
    ask('Uninhibit', new GLib.Variant('(u)', [cookie])).catch(this.releaseFailed);
  }
}
