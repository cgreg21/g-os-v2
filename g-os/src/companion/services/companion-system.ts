import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { type ResourceScope, readTrafficCounters, type TrafficCounters } from 'gnome-extension-framework/runtime';
import type { DataIndicatorService } from '../../panel/services/data-indicators.ts';
import { diskCapacity } from '../../widget-details/services/disk-capacity.ts';
import { processorSensor } from '../../widget-details/services/detail-sources.ts';

/** A disk fills slowly: it is read again once in this many measures. */
const DISK_EVERY = 12;

/** The measures of the computer, each time g-os takes them. What the computer does not tell is null. */
export function followSystem(data: DataIndicatorService, show: (values: object) => void, scope: ResourceScope): void {
  const cancellable = new Gio.Cancellable();
  scope.add(() => cancellable.cancel());
  let disk: { free: number; total: number } | null = null;
  let measures = 0;
  let sensor: string | undefined;
  let before: { counters: TrafficCounters | null; time: number } = { counters: null, time: 0 };
  scope.add(data.subscribeSystem(() => {
    const stats = data.system;
    if (!stats) return;
    if (measures++ % DISK_EVERY === 0) diskCapacity(Gio.File.new_for_path(GLib.get_home_dir()), cancellable).then((capacity) => { disk = capacity; }).catch(() => { /* It does not tell. */ });
    sensor ??= processorSensor(stats.temperatures.map(({ name }) => name));
    const temperature = stats.temperatures.find(({ name }) => name === sensor)?.value;
    const [counters, time] = [readTrafficCounters(GLib), GLib.get_monotonic_time() / 1e6];
    // Another connection has other counters: they do not compare.
    const seconds = before.counters && counters && before.counters.interfaces === counters.interfaces ? time - before.time : 0;
    const rate = (key: 'rx' | 'tx') => (seconds > 0 ? Math.round(Math.max(0, counters![key] - before.counters![key]) / seconds) : null);
    const [down, up] = [rate('rx'), rate('tx')];
    before = { counters, time };
    show({
      cpu: data.cpu === null ? null : Math.round(data.cpu), memory: Math.round(stats.memoryUsed / stats.memoryTotal * 100),
      used: stats.memoryUsed, total: stats.memoryTotal, load: stats.load, uptime: Math.round(stats.uptime),
      temperature: temperature === undefined ? null : Math.round(temperature), disk, down, up,
    });
  }));
}
