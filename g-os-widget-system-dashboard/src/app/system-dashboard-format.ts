/** Formats of the system dashboard, kept apart from GJS so they can be tested with Node. */

export interface TemperatureSensor {
  readonly name: string;
  readonly value: number;
}

/** The part of the system stats the dashboard reads. */
export interface DashboardStats {
  readonly memoryUsed: number;
  readonly memoryTotal: number;
  readonly temperatures: readonly TemperatureSensor[];
  readonly sensorError?: string | null;
}

/** What the dashboard shows after a reading. */
export interface DashboardView {
  readonly top: string;
  readonly value: string;
  readonly memory: string;
  readonly disk: string;
  readonly temperature: string;
}

export const DASHBOARD_LOADING: DashboardView = {
  top: 'CPU …', value: 'CPU …', memory: 'Mémoire …', disk: 'Stockage …', temperature: 'Températures …',
};

/** The processor in use, or the placeholder while there is no reading yet. */
export function cpuLabel(cpu: number | null): string {
  return cpu === null ? 'CPU …' : `CPU ${cpu} %`;
}

/** The top bar: the processor and the memory in use. */
export function topbarText(cpu: number | null, stats: DashboardStats, formatBytes: (bytes: number) => string): string {
  return `${cpuLabel(cpu)}  ·  RAM ${formatBytes(stats.memoryUsed)} / ${formatBytes(stats.memoryTotal)}`;
}

/** The memory in use and its total. */
export function memoryLine(stats: DashboardStats, formatBytes: (bytes: number) => string): string {
  return `Mémoire ${formatBytes(stats.memoryUsed)} / ${formatBytes(stats.memoryTotal)}`;
}

/** The temperatures of the sensors, or why they are missing. */
export function temperatureLine(stats: DashboardStats): string {
  const readings = stats.temperatures.map((sensor) => `${sensor.name} ${sensor.value.toFixed(1)} °C`).join(' · ');
  if (stats.sensorError) return `${readings ? `${readings} · ` : ''}Sondes : ${stats.sensorError}`;
  return readings || 'Aucune sonde thermique disponible';
}

/** The free and total space of the disk. */
export function diskLine(free: number, total: number, formatBytes: (bytes: number) => string): string {
  return `Stockage ${formatBytes(free)} libres / ${formatBytes(total)}`;
}
