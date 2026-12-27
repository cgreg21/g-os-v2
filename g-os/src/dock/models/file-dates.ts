/** The dates of the files of a folder, as they are read: today, yesterday... Times are in seconds, as those of files. */

export interface DateGroup<File> {
  readonly title: string;
  readonly files: File[];
}

const DAY = 86400000;

/** How many days before today, by the calendar: a file of last night is from yesterday. */
function daysAgo(time: number, now: Date): number {
  const date = new Date(time * 1000);
  const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  // Rounded: a day of the change of hour has 23 or 25 hours.
  return Math.round((midnight(now) - midnight(date)) / DAY);
}

const GROUPS: readonly [days: number, title: string][] = [
  [0, 'Aujourd’hui'], [1, 'Hier'], [7, '7 derniers jours'], [30, '30 derniers jours'], [Infinity, 'Plus ancien'],
];

/** Files by date, in the order they come in; empty groups are left out. */
export function groupByDate<File extends { modified?: number }>(files: readonly File[], now = new Date()): DateGroup<File>[] {
  const groups = GROUPS.map(([, title]) => ({ title, files: [] as File[] }));
  for (const file of files) {
    const days = file.modified ? daysAgo(file.modified, now) : Infinity;
    groups[GROUPS.findIndex(([limit]) => days <= limit)]!.files.push(file);
  }
  return groups.filter((group) => group.files.length > 0);
}

/** A date for a narrow column. */
export function shortDate(time: number | undefined, now = new Date()): string {
  if (!time) return '';
  const date = new Date(time * 1000);
  const days = daysAgo(time, now);
  if (days === 0) return date.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Hier';
  return date.toLocaleDateString('fr', date.getFullYear() === now.getFullYear()
    ? { day: 'numeric', month: 'short' } : { day: '2-digit', month: '2-digit', year: 'numeric' });
}
