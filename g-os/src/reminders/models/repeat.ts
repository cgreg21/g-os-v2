import { minutesOf, timeText } from '../../common/models/day-time.ts';
import { DAY_NAME, DAYS, dateText, dayText, HOUR, MONTH, MONTHS, PART, phrase, type Take } from './moment-words.ts';

/** How a reminder comes back: found in a French sentence, written back, and counted. Plain data, tested with Node. */
export interface Repeat {
  readonly unit: 'minute' | 'day' | 'week' | 'month' | 'year';
  /** Every so many units. */
  readonly every: number;
  /** The days of a week, Sunday being 0. */
  readonly days?: readonly number[];
  /** The day of a month or of a year: the 31st stays the last day of the shorter months. */
  readonly date?: number;
}

const UNITS = ['minute', 'day', 'week', 'month', 'year'];
const WORKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [6, 0];
const NUMBERS: Readonly<Record<string, number>> = {
  deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20, trente: 30,
};
const NUMBER = `(\\d{1,3}|${Object.keys(NUMBERS).join('|')})`;
const EVERY = '(?:tous les|toutes les|chaque)';

const ON_WORKDAYS = phrase(`(?:(?:(?:${EVERY}|les) )?(?:jour|${PART})s? (?:en semaine|de (?:la )?semaine|du lundi au vendredi|ouvr(?:é|able)s?)|en semaine|du lundi au vendredi)`);
const ON_WEEKENDS = phrase(`${EVERY} week[- ]?ends?`);
const ON_DAYS = phrase(`${EVERY} ${DAY_NAME}s?(?:(?:,| et|, et) (?:(?:${EVERY}|les) )?${DAY_NAME}s?)*(?: ${PART}s?)?`);
const ON_PARTS = phrase(`${EVERY} ${PART}s?`);
const ON_DATE = phrase(`${EVERY} (\\d{1,2})(?:er)? ${MONTH}`);
const ON_DAY_OF_MONTH = phrase(`${EVERY} (\\d{1,2})(?:er)? du mois`);
const ONE_IN = phrase(`une? (?:(jour|semaine|mois|an|année)|${DAY_NAME}|${PART}) sur ${NUMBER}`);
const EVERY_HOURS = phrase('toutes les (\\d{1,2}) ?h ?(\\d{2})');
const EVERY_UNIT = phrase(`(?:de )?${EVERY} (?:${NUMBER} ?)?(jour|semaine|mois|ans?|année|demi-heure|quart d'heure|heure|h|minute|min|mn)s?(?: d'heure)?`);

const numberOf = (text: string | undefined): number => text ? NUMBERS[text.toLowerCase()] ?? Number(text) : 1;

function everyUnit(unit: string, every: number): Repeat {
  if (/^j/i.test(unit)) return every === 15 ? { unit: 'week', every: 2 } : { unit: 'day', every }; // "quinze jours" are two weeks.
  if (/^s/i.test(unit)) return { unit: 'week', every };
  if (/^mo/i.test(unit)) return { unit: 'month', every };
  if (/^a/i.test(unit)) return { unit: 'year', every };
  return { unit: 'minute', every: every * (/^d/i.test(unit) ? 30 : /^q/i.test(unit) ? 15 : /^h/i.test(unit) ? HOUR : 1) };
}

export interface ReadRepeat {
  readonly repeat: Repeat;
  /** The part of the day said with it: "tous les soirs". */
  readonly part?: string | undefined;
  /** The month said with it: "tous les 3 janvier". */
  readonly month?: number;
}

/** Takes how a reminder comes back out of a sentence; null when it comes once. */
export function takeRepeat(take: Take): ReadRepeat | null {
  let found: RegExpExecArray | null;
  if ((found = take(ON_WORKDAYS))) return { repeat: { unit: 'week', every: 1, days: WORKDAYS }, part: found[1] };
  if (take(ON_WEEKENDS)) return { repeat: { unit: 'week', every: 1, days: WEEKEND } };
  if ((found = take(ON_DAYS))) {
    const said = found[0].toLowerCase();
    return { repeat: { unit: 'week', every: 1, days: [1, 2, 3, 4, 5, 6, 0].filter((day) => said.includes(DAYS[day]!)) }, part: found[3] };
  }
  if ((found = take(ON_PARTS))) return { repeat: { unit: 'day', every: 1 }, part: found[1] };
  if ((found = take(ON_DATE))) return { repeat: { unit: 'year', every: 1, date: Number(found[1]) }, month: MONTHS.indexOf(found[2]!.toLowerCase()) };
  if ((found = take(ON_DAY_OF_MONTH))) return { repeat: { unit: 'month', every: 1, date: Number(found[1]) } };
  if ((found = take(ONE_IN))) {
    const every = numberOf(found[4]);
    if (!every) return null;
    if (found[2]) return { repeat: { unit: 'week', every, days: [DAYS.indexOf(found[2].toLowerCase())] } };
    return { repeat: everyUnit(found[1] ?? 'jour', every), part: found[3] };
  }
  if ((found = take(EVERY_HOURS))) return { repeat: { unit: 'minute', every: Math.max(1, Number(found[1]) * HOUR + Number(found[2])) } };
  if ((found = take(EVERY_UNIT)) && numberOf(found[1])) return { repeat: everyUnit(found[2]!, numberOf(found[1])) };
  return null;
}

/** A day of a month, or the last one when the month is shorter; null for a day no month has. */
export function dayOfMonth(year: number, month: number, day: number): Date | null {
  return day < 1 || day > 31 ? null : new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()));
}

/** With the days that go without saying: those of its first time. */
export function startingOn(repeat: Repeat, day: Date, date = day.getDate()): Repeat {
  if (repeat.unit === 'week') return { ...repeat, days: repeat.days ?? [day.getDay()] };
  return repeat.unit === 'month' || repeat.unit === 'year' ? { ...repeat, date: repeat.date ?? date } : repeat;
}

/** The time that comes after this one. */
function after({ unit, every, days = [], date = 1 }: Repeat, at: Date): Date {
  if (unit === 'minute') return new Date(at.getTime() + every * 60_000);
  const [year, month, day] = [at.getFullYear(), at.getMonth(), at.getDate()];
  const same = (then: Date) => new Date(then.getFullYear(), then.getMonth(), then.getDate(), at.getHours(), at.getMinutes());
  if (unit === 'day') return same(new Date(year, month, day + every));
  if (unit === 'month') return same(dayOfMonth(year, month + every, date)!);
  if (unit === 'year') return same(dayOfMonth(year + every, month, date)!);
  let ahead = 1;
  while (ahead < 7 && !days.includes((at.getDay() + ahead) % 7)) ahead++;
  // The weeks left out are those between two weeks that start on a Monday.
  const monday = (at.getDay() + 6) % 7 + ahead >= 7;
  return same(new Date(year, month, day + ahead + (monday ? (every - 1) * 7 : 0)));
}

/** The first time that is still to come. */
export function nextAfter(repeat: Repeat, at: Date, now: Date): Date {
  if (repeat.unit === 'minute') {
    const step = repeat.every * 60_000;
    return new Date(at.getTime() + Math.max(1, Math.floor((now.getTime() - at.getTime()) / step) + 1) * step);
  }
  let next = after(repeat, at);
  while (next <= now) next = after(repeat, next);
  return next;
}

/** "Tous les mardis à 20:00", "Le 5 de chaque mois à 09:00", "Toutes les 2 h". */
export function repeatText({ unit, every, days = [], date = 1 }: Repeat, at: Date): string {
  if (unit === 'minute') {
    const [hours, minutes] = [Math.floor(every / HOUR), every % HOUR];
    if (!hours) return every === 1 ? 'Toutes les minutes' : `Toutes les ${every} min`;
    return every === HOUR ? 'Toutes les heures' : `Toutes les ${hours} h${minutes ? ` ${String(minutes).padStart(2, '0')}` : ''}`;
  }
  const time = ` à ${timeText(minutesOf(at))}`;
  if (unit === 'day') return (every === 1 ? 'Tous les jours' : every === 2 ? 'Un jour sur deux' : `Tous les ${every} jours`) + time;
  if (unit === 'month') return (every === 1 ? `Le ${dayText(date)} de chaque mois` : `Tous les ${every} mois, le ${dayText(date)}`) + time;
  if (unit === 'year') return `${every === 1 ? 'Tous les ans' : `Tous les ${every} ans`}, le ${dateText(date, at.getMonth())}${time}`;
  const names = days.map((day) => DAYS[day]!);
  const list = (words: readonly string[]) => words.length > 1 ? `${words.slice(0, -1).join(', ')} et ${words.at(-1)}` : words[0]!;
  if (every === 2 && names.length === 1) return `Un ${names[0]} sur deux${time}`;
  if (every > 1) return `Toutes les ${every} semaines, le ${list(names)}${time}`;
  if (String(days) === String(WORKDAYS)) return `Du lundi au vendredi${time}`;
  if (String(days) === String(WEEKEND)) return `Tous les week-ends${time}`;
  return (names.length === 7 ? 'Tous les jours' : `Tous les ${list(names.map((name) => `${name}s`))}`) + time;
}

export const isRepeat = (value: any): value is Repeat => UNITS.includes(value?.unit) && Number.isInteger(value.every) && value.every > 0
  && (value.unit !== 'week' || (Array.isArray(value.days) && value.days.some((day: unknown) => DAYS[day as number])))
  && (!['month', 'year'].includes(value.unit) || (Number.isInteger(value.date) && value.date >= 1 && value.date <= 31));
