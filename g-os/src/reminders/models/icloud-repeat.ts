import type { Repeat } from './repeat.ts';

/** How a reminder comes back in iCloud, as the bridge (icloud/icloud.py) says it. */
export interface Rule {
  /** 0 every day, 1 week, 2 month, 3 year, 4 hour. */
  readonly frequency: number;
  readonly interval: number;
  /** The days of the week, Sunday being 0. */
  readonly days: readonly number[];
  /** The days of the month: -1 is the last one. */
  readonly dates: readonly number[];
  /** It has more to it, that g-os does not know. */
  readonly other?: boolean;
}

const UNITS = ['day', 'week', 'month', 'year'] as const;
const HOUR = 60;

/** The rule of a reminder; null for what iCloud cannot say, as "toutes les 20 min". */
export function ruleOf({ unit, every, days = [], date = 1 }: Repeat): Rule | null {
  const rule = (frequency: number, interval = every, more: Partial<Rule> = {}): Rule => ({ frequency, interval, days: [], dates: [], ...more });
  if (unit === 'minute') return every % HOUR ? null : rule(4, every / HOUR);
  if (unit === 'week') return rule(1, every, { days });
  // iCloud leaves out the months without a 31st, where g-os takes their last day.
  if (unit === 'month') return rule(2, every, { dates: [date === 31 ? -1 : date] });
  return rule(UNITS.indexOf(unit));
}

/** How a reminder comes back in g-os; null for what g-os cannot say, as "le premier lundi du mois". */
export function repeatOf({ frequency, interval, days, dates, other }: Rule, at: Date): Repeat | null {
  if (other || interval < 1) return null;
  const plain = !days.length && !dates.length;
  if (frequency === 4) return plain ? { unit: 'minute', every: interval * HOUR } : null;
  const unit = UNITS[frequency];
  if (unit === 'week') return dates.length ? null : { unit, every: interval, days: days.length ? [...days] : [at.getDay()] };
  if (!unit || days.length || dates.length > 1) return null;
  const [date = at.getDate()] = dates;
  if (unit === 'day') return plain ? { unit, every: interval } : null;
  if (unit === 'year') return date === at.getDate() ? { unit, every: interval, date } : null;
  return date === -1 || (date >= 1 && date <= 31) ? { unit, every: interval, date: date === -1 ? 31 : date } : null;
}
