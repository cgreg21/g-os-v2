import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import { errorMessage, gioCall } from 'gnome-extension-framework/runtime';
import { mayHoldMenuBar, pickFrame, ROLE, type AccessibleEntry } from '../models/accessible-menu.ts';
import { sameApplication, type ProcessIdentity } from '../models/process-match.ts';
import { busProcess, windowProcess } from './process-identity.ts';

/** An object of an application on the accessibility bus. */
export type Accessible = readonly [bus: string, path: string];
export interface AccessibleObject extends AccessibleEntry {
  readonly ref: Accessible;
}

const ACCESSIBLE = 'org.a11y.atspi.Accessible';
const ACTION = 'org.a11y.atspi.Action';
const REGISTRY: Accessible = ['org.a11y.atspi.Registry', '/org/a11y/atspi/accessible/root'];
/** An application that is busy must not hold the menus of the bar for long. */
const TIMEOUT = 1500;
/** Objects looked at before giving up, and how deep: a menu bar is near the top of its window. */
const MOST = 250;
const DEPTH = 8;

/** One connection to the accessibility bus, where GTK 3, wxWidgets, Qt… describe their windows, menus included. */
export class AccessibilityBus {
  private connection: Gio.DBusConnection | null = null;
  private opening: Promise<Gio.DBusConnection> | null = null;
  private readonly processes = new Map<string, Promise<ProcessIdentity>>();
  private readonly token = new Gio.Cancellable();

  private open(): Promise<Gio.DBusConnection> {
    if (this.connection && !this.connection.is_closed()) return Promise.resolve(this.connection);
    this.processes.clear();
    this.opening ??= (async () => {
      const reply = await gioCall<GLib.Variant>(
        (done) => Gio.DBus.session.call('org.a11y.Bus', '/org/a11y/bus', 'org.a11y.Bus', 'GetAddress', null,
          new GLib.VariantType('(s)'), Gio.DBusCallFlags.NONE, TIMEOUT, this.token, done),
        (source, result) => (source as Gio.DBusConnection).call_finish(result));
      const [address] = reply.deepUnpack<[string]>();
      const flags = Gio.DBusConnectionFlags.AUTHENTICATION_CLIENT | Gio.DBusConnectionFlags.MESSAGE_BUS_CONNECTION;
      this.connection = await gioCall<Gio.DBusConnection>(
        (done) => Gio.DBusConnection.new_for_address(address, flags, null, this.token, done),
        (_source, result) => Gio.DBusConnection.new_for_address_finish(result));
      return this.connection;
    })().finally(() => { this.opening = null; });
    return this.opening;
  }

  private async call<T>([bus, path]: Accessible, iface: string, method: string, parameters: GLib.Variant | null, reply: string): Promise<T> {
    const connection = await this.open();
    const answer = await gioCall<GLib.Variant>(
      (done) => connection.call(bus, path, iface, method, parameters, new GLib.VariantType(reply), Gio.DBusCallFlags.NONE, TIMEOUT, this.token, done),
      (source, result) => (source as Gio.DBusConnection).call_finish(result));
    return (answer.recursiveUnpack() as [T])[0];
  }

  children(ref: Accessible): Promise<Accessible[]> {
    return this.call(ref, ACCESSIBLE, 'GetChildren', null, '(a(so))');
  }

  role(ref: Accessible): Promise<number> {
    return this.call(ref, ACCESSIBLE, 'GetRole', null, '(u)');
  }

  private async frame(ref: Accessible): Promise<{ ref: Accessible; name: string; states: number[] }> {
    const [name, states] = await Promise.all([
      this.call<string>(ref, 'org.freedesktop.DBus.Properties', 'Get', new GLib.Variant('(ss)', [ACCESSIBLE, 'Name']), '(v)'),
      this.call<number[]>(ref, ACCESSIBLE, 'GetState', null, '(au)'),
    ]);
    return { ref, name, states };
  }

  /** What is needed to draw an entry of a menu. */
  async describe(ref: Accessible): Promise<AccessibleObject> {
    const [role, frame, binding] = await Promise.all([
      this.role(ref), this.frame(ref),
      this.call<string>(ref, ACTION, 'GetKeyBinding', new GLib.Variant('(i)', [0]), '(s)').catch(() => ''),
    ]);
    return { ...frame, role, binding };
  }

  /** Clicks an entry. No answer is awaited: a dialog can keep the application from giving it. */
  press(ref: Accessible): void {
    this.connection?.call(ref[0], ref[1], ACTION, 'DoAction', new GLib.Variant('(i)', [0]), null, Gio.DBusCallFlags.NONE, TIMEOUT, null, null);
  }

  private async applications(window: Meta.Window): Promise<Accessible[]> {
    const wanted = windowProcess(window);
    const all = await this.children(REGISTRY);
    const connection = await this.open();
    const found = await Promise.all(all.map(async (ref) => {
      let process = this.processes.get(ref[0]);
      if (!process) this.processes.set(ref[0], process = busProcess(connection, ref[0]));
      return sameApplication(wanted, await process);
    }));
    return all.filter((_ref, index) => found[index]);
  }

  /** The menu bar of a window, wherever its application put it; null when there is none. */
  async findMenuBar(window: Meta.Window): Promise<Accessible | null> {
    const applications = await this.applications(window);
    const frames = await Promise.all((await Promise.all(applications.map((ref) => this.children(ref)))).flat().map((ref) => this.frame(ref)));
    for (const frame of pickFrame(frames, window.get_title() ?? '')) {
      const bar = await this.searchBar(frame.ref);
      if (bar) return bar;
    }
    return null;
  }

  private async searchBar(root: Accessible): Promise<Accessible | null> {
    let level: Accessible[] = [root];
    for (let depth = 0, seen = 0; depth < DEPTH && level.length && seen < MOST; depth++) {
      const next = (await Promise.all(level.map((ref) => this.children(ref)))).flat().slice(0, MOST - seen);
      seen += next.length;
      const roles = await Promise.all(next.map((ref) => this.role(ref)));
      const bar = next.find((_ref, index) => roles[index] === ROLE.menuBar);
      if (bar) return bar;
      level = next.filter((_ref, index) => mayHoldMenuBar(roles[index]!));
    }
    return null;
  }

  destroy(): void {
    this.token.cancel();
    this.connection?.close(null, null);
    this.connection = null;
    this.processes.clear();
  }
}

/** Says what went wrong, unless the application simply left. */
export function reportAccessibility(error: unknown): void {
  const message = errorMessage(error);
  if (!/UnknownObject|UnknownMethod|NoReply|ServiceUnknown|NameHasNoOwner|Cancelled|Disconnected|closed|annul|délai|fermée|timeout|timed out/i.test(message))
    console.debug(`G-OS menus: ${message}`);
}
