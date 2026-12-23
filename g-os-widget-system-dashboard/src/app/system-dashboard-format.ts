/** Formats of the system dashboard, kept apart from GJS so they can be tested with Node. */

export interface TemperatureSensor {
  readonly name: string;
  readonly value: number;
}

/** The part of the system stats the dashboard reads. */
export interface DashboardStats {
  readonly memoryUsed: number;
  readonly memoryTotal: number;
  readonly load: number;
  readonly temperatures: readonly TemperatureSensor[];
}

/** A ring with its name and a detail under it. */
export interface Gauge {
  readonly name: string;
  /** From 0 to 100. */
  readonly level: number;
  /** In the ring. */
  readonly text: string;
  readonly detail: string;
}

type FormatBytes = (bytes: number) => string;

/** The values the curve of the processor keeps: g-os draws as many. */
const KEPT_VALUES = 32;
/** From this temperature, it is shown in orange. */
const HOT = 85;

const percent = (part: number, total: number): number => (total > 0 ? Math.max(0, Math.min(100, Math.round(part / total * 100))) : 0);

/** « 8,9 Gio », and « 310 Gio » without its decimal: little room is left under a ring. */
export function shortBytes(bytes: number, format: FormatBytes): string {
  return format(bytes).replace(/^(\d+)\.(\d+)/, (_all, whole: string, decimals: string) =>
    (whole.length > 1 ? String(Math.round(Number(`${whole}.${decimals}`))) : `${whole},${decimals}`));
}

/** A gauge without a reading: « … » while it is awaited, « — » when it cannot be read. */
export function emptyGauge(name: string, text = '…'): Gauge {
  return { name, level: 0, text, detail: '' };
}

/** The processor needs two readings. */
export function processorGauge(cpu: number | null, stats: DashboardStats): Gauge {
  const detail = `Charge ${stats.load.toFixed(1).replace('.', ',')}`;
  return cpu === null ? { ...emptyGauge('Processeur'), detail } : { name: 'Processeur', level: cpu, text: `${cpu} %`, detail };
}

export function memoryGauge({ memoryUsed, memoryTotal }: DashboardStats, format: FormatBytes): Gauge {
  const level = percent(memoryUsed, memoryTotal);
  return { name: 'Mémoire', level, text: `${level} %`, detail: shortBytes(memoryUsed, format) };
}

export function diskGauge(free: number, total: number, format: FormatBytes): Gauge {
  const level = percent(total - free, total);
  return { name: 'Disque', level, text: `${level} %`, detail: `${shortBytes(free, format)} libres` };
}

/** The Dock: the processor in use. */
export function processorText(cpu: number | null): string {
  return cpu === null ? 'CPU …' : `CPU ${cpu} %`;
}

/** The top bar: the processor and the memory in use. */
export function topbarText(cpu: number | null, stats: DashboardStats): string {
  return `${processorText(cpu)} · RAM ${percent(stats.memoryUsed, stats.memoryTotal)} %`;
}

/** The hottest sensor; empty when there is none. */
export function temperature(sensors: readonly TemperatureSensor[]): { readonly text: string; readonly hot: boolean } {
  if (sensors.length === 0) return { text: '', hot: false };
  const value = Math.max(...sensors.map((sensor) => sensor.value));
  return { text: `${Math.round(value)} °C`, hot: value >= HOT };
}

/** The values of the curve with a new one at the end. */
export function withValue(values: readonly number[], value: number | null): readonly number[] {
  return value === null ? values : [...values, value].slice(-KEPT_VALUES);
}

/** Sizes in pixels. */
export interface DashboardSizes {
  readonly column: number;
  readonly ring: number;
  readonly curveWidth: number;
  /** 0 when there is no room for a curve. */
  readonly curveHeight: number;
}

/** Both sides of a card, its title, and the two lines under the rings with the spaces around. */
const PADDING = 30;
const TITLE = 20;
const LINES = 40;
const LARGEST_RING = 96;
const LOWEST_CURVE = 24;
const HIGHEST_CURVE = 140;

/** The rings share the width of the card, the curve takes the height that is left. */
export function dashboardSizes(width: number, height: number): DashboardSizes {
  const curveWidth = width - PADDING;
  const column = Math.floor(curveWidth / 3);
  const ring = Math.max(48, Math.min(LARGEST_RING, column - 10, height - PADDING - TITLE - LINES));
  const left = height - PADDING - TITLE - LINES - ring;
  return { column, ring, curveWidth, curveHeight: left < LOWEST_CURVE ? 0 : Math.min(HIGHEST_CURVE, left) };
}
