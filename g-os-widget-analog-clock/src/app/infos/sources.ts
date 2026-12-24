import Gio from 'gi://Gio';
import { cpuUsage, createUPowerDisplayDeviceProxy, readUPowerBatteryInfo, type GosWidgetContext, type SystemStats } from 'gnome-extension-framework/runtime';
import { batteryReading, dateReading, emptyReading, eventReading, useReading, weatherReading, type InfoKind, type Reading } from './readings.ts';

type Api = GosWidgetContext['api'];
type Show = (reading: Reading) => void;

/** What the first versions of g-os do not have. */
interface EventApi {
  watchNextEvent?(callback: (event: { readonly title: string; readonly start: Date } | null) => void): void;
}

function watchBattery(api: Api, show: Show): void {
  let alive = true;
  api.onCleanup(() => { alive = false; });
  createUPowerDisplayDeviceProxy(Gio as unknown as Parameters<typeof createUPowerDisplayDeviceProxy>[0]).then((device) => {
    if (!alive) return;
    const update = () => {
      const info = readUPowerBatteryInfo(device);
      show(batteryReading(info?.percentage ?? null, info?.state !== 'discharging'));
    };
    api.connect(device, 'g-properties-changed', update);
    update();
  }).catch(() => undefined);
}

/** How often the processor and the memory are read, in milliseconds. */
const USE_PERIOD = 3000;

function watchUse(api: Api, kind: 'cpu' | 'memory', show: Show): void {
  let previous: SystemStats | null = null;
  let pending = false;
  const update = () => {
    // A reading in progress is not repeated.
    if (pending) return;
    pending = true;
    api.systemStats().then((raw) => {
      const stats = raw as unknown as SystemStats;
      const use = kind === 'cpu' ? cpuUsage(previous, stats) : (stats.memoryUsed / stats.memoryTotal) * 100;
      previous = stats;
      // The processor needs two readings.
      if (use !== null) show(useReading(kind, use / 100));
    }).catch(() => show(emptyReading(kind))).finally(() => { pending = false; });
  };
  api.every(USE_PERIOD, update);
  update();
}

/** Follows one kind of information for as long as the widget lives. */
export function watchInfo(api: Api, kind: InfoKind, show: Show): void {
  switch (kind) {
    case 'date': {
      show(dateReading(new Date()));
      return api.watchClock(() => show(dateReading(new Date())));
    }
    case 'battery': return watchBattery(api, show);
    case 'cpu':
    case 'memory': return watchUse(api, kind, show);
    case 'weather': return api.watchWeather((update) => show(weatherReading((update as { weather?: Parameters<typeof weatherReading>[0] }).weather)));
    case 'event': return (api as unknown as EventApi).watchNextEvent?.((event) => show(eventReading(event, new Date())));
  }
}
