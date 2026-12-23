/**
 * Reads every device of UPower on the system bus, with Gio's D-Bus proxies. The types are the subset used here,
 * so the module stays free of GJS imports and the parsing can be tested with Node.
 */
import type { RawDevice } from './batteries-format.ts';

export interface DBusVariantLike {
  deep_unpack(): unknown;
}

export interface DBusProxyLike {
  get_cached_property(name: string): DBusVariantLike | null;
  call(method: string, parameters: unknown, flags: unknown, timeout: number, cancellable: null,
    callback: (source: DBusProxyLike, result: unknown) => void): void;
  call_finish(result: unknown): DBusVariantLike;
}

/** The system bus, to be told about the accessories that come and go. */
export interface DBusLike {
  signal_subscribe(sender: string, iface: string, member: null, path: string, detail: null, flags: number, callback: () => void): number;
  signal_unsubscribe(id: number): void;
}

export interface GioLike {
  readonly DBus: { readonly system: DBusLike };
  readonly BusType: { readonly SYSTEM: unknown };
  readonly DBusProxyFlags: { readonly NONE: unknown };
  readonly DBusCallFlags: { readonly NONE: unknown };
  readonly DBusProxy: {
    new_for_bus(busType: unknown, flags: unknown, info: null, name: string, path: string, iface: string,
      cancellable: null, callback: (source: unknown, result: unknown) => void): void;
    new_for_bus_finish(result: unknown): DBusProxyLike;
  };
}

const SERVICE = 'org.freedesktop.UPower';
const MANAGER_PATH = '/org/freedesktop/UPower';

function newProxy(Gio: GioLike, path: string, iface: string): Promise<DBusProxyLike> {
  return new Promise((resolve, reject) => {
    Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.NONE, null, SERVICE, path, iface, null,
      (_source, result) => {
        try {
          resolve(Gio.DBusProxy.new_for_bus_finish(result));
        }
        catch (error) {
          reject(error);
        }
      });
  });
}

function cached(proxy: DBusProxyLike, name: string): unknown {
  return proxy.get_cached_property(name)?.deep_unpack();
}

/** Calls back when a device is added or removed, until the returned function is called. */
export function watchDevices({ DBus: { system } }: GioLike, changed: () => void): () => void {
  const id = system.signal_subscribe(SERVICE, SERVICE, null, MANAGER_PATH, null, 0, changed);
  return () => system.signal_unsubscribe(id);
}

/** The paths of every UPower device. */
export function enumerateDevicePaths(Gio: GioLike): Promise<string[]> {
  return newProxy(Gio, MANAGER_PATH, SERVICE).then((manager) => new Promise((resolve, reject) => {
    manager.call('EnumerateDevices', null, Gio.DBusCallFlags.NONE, -1, null, (source, result) => {
      try {
        const [paths] = source.call_finish(result).deep_unpack() as [string[]];
        resolve(paths);
      }
      catch (error) {
        reject(error);
      }
    });
  }));
}

/** The raw properties of one device; the cached properties are filled when its proxy is created. */
export async function readDevice(Gio: GioLike, path: string): Promise<RawDevice> {
  const proxy = await newProxy(Gio, path, 'org.freedesktop.UPower.Device');
  return {
    path,
    type: Number(cached(proxy, 'Type') ?? 0),
    isPresent: Boolean(cached(proxy, 'IsPresent')),
    isRechargeable: Boolean(cached(proxy, 'IsRechargeable')),
    percentage: Number(cached(proxy, 'Percentage') ?? 0),
    state: Number(cached(proxy, 'State') ?? 0),
    model: String(cached(proxy, 'Model') ?? ''),
    powerSupply: Boolean(cached(proxy, 'PowerSupply')),
  };
}

/** Every device, read in parallel; a device that cannot be read is left out rather than failing the others. */
export async function readAllDevices(Gio: GioLike): Promise<RawDevice[]> {
  const paths = await enumerateDevicePaths(Gio);
  const results = await Promise.allSettled(paths.map((path) => readDevice(Gio, path)));
  return results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
}
