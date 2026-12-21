/** Formats of the system monitor, kept apart from GJS so they can be tested with Node. */

/** The curve keeps the last values. */
export const HISTORY_LENGTH = 32;

/** The top bar: the processor and the memory in use. */
export function monitorTopText(cpu: number, memoryUsed: number, formatBytes: (bytes: number) => string): string {
  return `CPU ${cpu} %  ·  RAM ${formatBytes(memoryUsed)}`;
}

/** The value of the card: the processor in use. */
export function cpuText(cpu: number): string {
  return `CPU ${cpu} %`;
}

/** The memory in use and its total. */
export function memoryText(used: number, total: number, formatBytes: (bytes: number) => string): string {
  return `RAM ${formatBytes(used)} / ${formatBytes(total)}`;
}

/** The load and the time since the start. */
export function activityText(load: number, uptimeSeconds: number, formatDuration: (milliseconds: number) => string): string {
  return `Charge ${load.toFixed(2)}  |  Actif ${formatDuration(uptimeSeconds * 1000)}`;
}

/** The history with a new value, at most HISTORY_LENGTH values. */
export function pushHistory(history: readonly number[], value: number): number[] {
  return [...history, value].slice(-HISTORY_LENGTH);
}
