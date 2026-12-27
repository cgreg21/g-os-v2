import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import { gioCall } from 'gnome-extension-framework/runtime';
import { flatpakScope, type ProcessIdentity } from '../models/process-match.ts';

const UNKNOWN: ProcessIdentity = { pid: 0, scope: '' };

/** A process and its Flatpak instance. `/proc` is in memory: reading it does not wait for a disk. */
function identify(pid: number): ProcessIdentity {
  if (pid <= 0) return UNKNOWN;
  try {
    const [, bytes] = GLib.file_get_contents(`/proc/${pid}/cgroup`);
    return { pid, scope: flatpakScope(new TextDecoder().decode(bytes)) };
  } catch {
    return { pid, scope: '' };
  }
}

export const windowProcess = (window: Meta.Window): ProcessIdentity => identify(window.get_pid());

/** The process behind a name of a bus; unknown when it has already left. */
export async function busProcess(connection: Gio.DBusConnection, name: string): Promise<ProcessIdentity> {
  try {
    const reply = await gioCall<GLib.Variant>(
      (done) => connection.call('org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'GetConnectionUnixProcessID',
        new GLib.Variant('(s)', [name]), new GLib.VariantType('(u)'), Gio.DBusCallFlags.NONE, 3000, null, done),
      (source, result) => (source as Gio.DBusConnection).call_finish(result));
    return identify(reply.deepUnpack<[number]>()[0]);
  } catch {
    return UNKNOWN;
  }
}
