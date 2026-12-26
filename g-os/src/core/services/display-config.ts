import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { gioCall } from 'gnome-extension-framework/runtime';
import type { MonitorsPayload, MonitorsState } from '../models/monitors-config.ts';

const BUS = 'org.gnome.Mutter.DisplayConfig';
const PATH = '/org/gnome/Mutter/DisplayConfig';

/** How long Mutter keeps a configuration: until the screens change, or for good, after asking the user. */
export const TEMPORARY = 1;
export const PERSISTENT = 2;

const call = (method: string, parameters: GLib.Variant | null): Promise<GLib.Variant> => gioCall(
  (done) => Gio.DBus.session.call(BUS, PATH, BUS, method, parameters, null, Gio.DBusCallFlags.NONE, -1, null, done),
  (connection, result) => connection.call_finish(result));

/** The screens as Mutter sees them, with every mode and scale they can have. */
export async function readMonitors(): Promise<MonitorsState> {
  const [serial, monitors, logicalMonitors, properties] = (await call('GetCurrentState', null)).recursiveUnpack() as any[];
  return { serial, monitors, logicalMonitors, properties };
}

export async function applyMonitors({ serial, logicalMonitors, properties }: MonitorsPayload, method: number): Promise<void> {
  const options = properties.layout === undefined ? {} : { 'layout-mode': new GLib.Variant('u', properties.layout) };
  await call('ApplyMonitorsConfig', new GLib.Variant('(uua(iiduba(ssa{sv}))a{sv})', [serial, method, logicalMonitors, options] as any));
}
