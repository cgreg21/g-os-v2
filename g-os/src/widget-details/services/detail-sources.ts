import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import NM from 'gi://NM';
import * as Config from 'resource:///org/gnome/shell/misc/config.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { readTrafficCounters, type ResourceScope, type TrafficCounters } from 'gnome-extension-framework/runtime';
import { call } from '../../common/services/gio-call.ts';
import { createPowerDeviceClient } from '../../common/services/power-devices.ts';
import type { DataIndicatorService } from '../../panel/services/data-indicators.ts';
import {
  batteryRows, networkRows, processorName, systemRows, type ConnectionFacts, type DetailRow, type SystemFacts,
} from '../models/detail-rows.ts';

/** Gives lines, again each time they change, until the scope is disposed. */
export type DetailSource = (show: (rows: readonly DetailRow[]) => void, scope: ResourceScope) => void;

const BATTERY_SECONDS = 5;
const NETWORK_SECONDS = 2;

/** The files of /proc and /sys are in memory: they are read at once. */
function readText(path: string): string {
  try {
    return new TextDecoder().decode(GLib.file_get_contents(path)[1]);
  } catch {
    return '';
  }
}

function every(seconds: number, callback: () => void, scope: ResourceScope): void {
  const id = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, seconds, () => {
    callback();
    return GLib.SOURCE_CONTINUE;
  });
  scope.add(() => GLib.source_remove(id));
}

/** The sensor of the processor, among the ones that are read. */
function processorSensor(names: readonly string[]): string | undefined {
  const types = names.map((name) => [name, readText(`/sys/class/thermal/${name}/type`).trim()] as const);
  return (types.find(([, type]) => type === 'x86_pkg_temp') ?? types.find(([, type]) => /cpu/i.test(type)))?.[0];
}

function swapUsed(): number {
  const meminfo = readText('/proc/meminfo');
  const read = (name: string) => Number(new RegExp(`^${name}:\\s*(\\d+)`, 'm').exec(meminfo)?.[1] ?? 0) * 1024;
  return read('SwapTotal') - read('SwapFree');
}

export const systemDetails = (data: DataIndicatorService): DetailSource => (show, scope) => {
  const computer = {
    processor: processorName(readText('/proc/cpuinfo')),
    cores: GLib.get_num_processors(),
    system: (GLib.get_os_info('PRETTY_NAME') ?? 'Linux').replace(/\s*\(.*\)$/, ''),
    versions: `GNOME ${Config.PACKAGE_VERSION} · Linux ${readText('/proc/sys/kernel/osrelease').split('-')[0]!.trim()}`,
  };
  let disk: SystemFacts['disk'] = null;
  let sensor: string | undefined;
  const refresh = () => {
    const stats = data.system;
    if (!stats) return;
    sensor ??= processorSensor(stats.temperatures.map(({ name }) => name));
    show(systemRows({
      ...computer, disk, cpu: data.cpu, load: stats.load, uptime: stats.uptime,
      temperature: stats.temperatures.find(({ name }) => name === sensor)?.value ?? null,
      memoryUsed: stats.memoryUsed, memoryTotal: stats.memoryTotal, swapUsed: swapUsed(),
    }));
  };
  scope.add(data.subscribeSystem(refresh));
  const cancellable = new Gio.Cancellable();
  scope.add(() => cancellable.cancel());
  call<Gio.FileInfo>((done) => Gio.File.new_for_path(GLib.get_home_dir())
    .query_filesystem_info_async('filesystem::size,filesystem::free', GLib.PRIORITY_DEFAULT, cancellable, done),
  (source, result) => source.query_filesystem_info_finish(result)).then((info) => {
    disk = { free: info.get_attribute_uint64('filesystem::free'), total: info.get_attribute_uint64('filesystem::size') };
    refresh();
  }).catch(() => { /* Closed, or a disk that does not tell: its line is left out. */ });
};

export const batteryDetails: DetailSource = (show, scope) => {
  const client = createPowerDeviceClient(Gio);
  scope.add(() => client.dispose());
  const refresh = () => show(batteryRows(client.get_devices2().map((device: any) => ({
    path: device.get_object_path(), kind: device.kind, model: device.model ?? '', powersComputer: device.power_supply,
    present: device.is_present, percentage: device.percentage, state: device.state, timeToEmpty: device.time_to_empty ?? 0,
    timeToFull: device.time_to_full ?? 0, rate: device.energy_rate ?? 0, health: device.capacity ?? 0,
  }))));
  for (const signal of ['device-added', 'device-removed']) scope.connect(client, signal, refresh);
  every(BATTERY_SECONDS, refresh, scope);
  refresh();
};

/** The connections in use, from the client GNOME already has. */
function connections(): ConnectionFacts[] {
  const client: NM.Client | undefined = (Main.panel.statusArea as any).quickSettings?._network?._client;
  return (client?.get_active_connections() ?? [])
    .filter((connection) => connection.get_state() === NM.ActiveConnectionState.ACTIVATED)
    .map((connection) => {
      const device = connection.get_devices()[0];
      return {
        key: connection.get_uuid(), name: connection.get_id(), type: connection.get_connection_type(), interface: device?.get_iface() ?? '',
        address: connection.get_ip4_config()?.get_addresses()[0]?.get_address() ?? '',
        strength: device instanceof NM.DeviceWifi ? device.get_active_access_point()?.get_strength() ?? null : null,
      };
    });
}

export const networkDetails: DetailSource = (show, scope) => {
  let previous: TrafficCounters | null = null;
  let previousTime = 0;
  const refresh = () => {
    const counters = readTrafficCounters(GLib);
    const time = GLib.get_monotonic_time() / 1e6;
    // Another connection has other counters: they do not compare.
    const seconds = previous && previous.interfaces === counters?.interfaces ? time - previousTime : 0;
    const rate = (now: number, before: number) => (seconds > 0 ? Math.max(0, now - before) / seconds : null);
    show(networkRows(connections(), counters && {
      received: counters.rx, sent: counters.tx, down: rate(counters.rx, previous?.rx ?? 0), up: rate(counters.tx, previous?.tx ?? 0),
    }));
    previous = counters;
    previousTime = time;
  };
  every(NETWORK_SECONDS, refresh, scope);
  refresh();
};
