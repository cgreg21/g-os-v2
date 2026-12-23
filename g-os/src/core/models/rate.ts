const UNITS = ['o/s', 'Kio/s', 'Mio/s', 'Gio/s'] as const;

/** Bytes per second as « 805 o/s », « 1,6 Kio/s » or « 12 Mio/s »: three digits at most, so that the width stays steady. */
export function rateText(bytes: number): string {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (Math.round(value) >= 1000 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = unit > 0 && value < 9.95 ? value.toFixed(1).replace('.', ',') : String(Math.round(value));
  return `${text} ${UNITS[unit]}`;
}
