import { timeText, minutesOf } from '../../common/models/day-time.ts';
import { dateText, DAY_NAME, DAYS, HOUR, MONTH, MONTHS, PART, PARTS, phrase, type Take } from './moment-words.ts';
import { dayOfMonth, nextAfter, startingOn, takeRepeat, type Repeat } from './repeat.ts';

/** Finds when a reminder is for in a French sentence, and writes it back. Plain data, so it can be tested with Node. */

export interface ReadReminder {
  /** What is left of the sentence once the moment is taken out. */
  readonly text: string;
  /** The first time, when it comes back. */
  readonly at: Date;
  readonly repeat?: Repeat;
}

/** The time of a day given without any. */
const MORNING = PARTS.matin!;
/** The lengths written with "un" or "une", in minutes. */
const LENGTHS: Readonly<Record<string, number>> = { minute: 1, "quart d'heure": 15, 'demi-heure': 30, heure: HOUR, 'heure et demie': 90 };

/** What may come before a day and before a date. */
const FROM = '(?:(?:pour|ce|le|dès|à partir de) )?';
const ON_THE = '(?:(?:(?:pour|dès) )?le|à partir du)';

const IN_ONE = phrase(`dans une? (${Object.keys(LENGTHS).sort((a, b) => b.length - a.length).join('|')})`);
const IN_HOURS = phrase('dans (\\d{1,3}) ?h(?:eures?)?(?: ?(\\d{1,2})(?: ?(?:min(?:utes?)?|mn))?)?');
const IN_MINUTES = phrase('dans (\\d{1,4}) ?(?:min(?:utes?)?|mn)');
const IN_DAYS = phrase('dans (\\d{1,3}|une?) ?(j(?:ours?)?|semaines?|mois)');
const NEAR_DAY = phrase(`(?:(?:pour|dès|à partir d(?:e |'))\\s?)?(aujourd'hui|après-demain|demain)(?: ${PART})?`);
const WEEKDAY = phrase(`${FROM}${DAY_NAME}( prochain)?(?: ${PART})?`);
const DATE = phrase(`${ON_THE} (\\d{1,2})(?:er)? ${MONTH}(?: (\\d{4}))?(?: ${PART})?`);
const SHORT_DATE = phrase(`${ON_THE} (\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?`);
const DAY_OF_MONTH = phrase(`${ON_THE} (\\d{1,2})(?:er)?(?! ?(?:h|:|/))`);
const THIS_PART = phrase(`(?:pour )?(?:ce|cet) ${PART}`);
const NOON = phrase('(?:à partir de|dès|à|vers|pour) (midi|minuit)');
const TIME = phrase(`(?<!(?:de|pendant|durant) )(?:(?:à partir de|dès|à|a|vers|pour) )?(\\d{1,2}) ?(?:h(?:eures?)?|:) ?(\\d{2}|et demie|et quart)?(?: (?:du|de l')\\s?${PART})?`);

/** The typed text as the patterns know it, letter for letter: the places found in one are those of the other. */
const plain = (text: string): string => text.replace(/[’`´]/g, "'").replace(/\s/g, ' ').normalize('NFC')
  .replace(/apres(?=[- ](?:demain|midi))/gi, (word) => `${word.slice(0, 3)}è${word.slice(4)}`)
  .replace(/(après) (?=demain|midi)/gi, '$1-').replace(/(demi) (?=heure)/gi, '$1-')
  .replace(/fevrier/gi, 'février').replace(/aout/gi, 'août').replace(/decembre/gi, 'décembre');

const addDays = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** A day of the calendar; null when it does not exist. */
function calendarDay(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month, day);
  return date.getMonth() === month % 12 && date.getDate() === day ? date : null;
}

interface SaidDay {
  /** Null when the calendar does not have it. */
  readonly day: Date | null;
  /** The same day once more, for when its time is over. */
  readonly next?: () => Date | null;
  readonly part?: string | undefined;
  /** The time that goes without saying, in minutes. */
  readonly time?: number;
  /** The day of the month, as it is said. */
  readonly date?: number;
}

/** The day of a sentence; null when it says none. */
function takeDay(take: Take, now: Date, dayOf: typeof calendarDay): SaidDay | null {
  const today = addDays(now, 0);
  const [year, month] = [today.getFullYear(), today.getMonth()];
  /** A date without its year, or without its month, is the next one. */
  const coming = (date: number, first: Date | null, next: () => Date | null, part?: string): SaidDay =>
    ({ day: first && first < today ? next() : first, next, part, date });
  const ofYear = (date: number, inMonth: number, inYear?: string, part?: string): SaidDay => inYear
    ? { day: dayOf(Number(inYear), inMonth, date), part, date }
    : coming(date, dayOf(year, inMonth, date), () => dayOf(year + 1, inMonth, date), part);

  let found: RegExpExecArray | null;
  if ((found = take(IN_DAYS))) {
    const count = Number(found[1]) || 1;
    const unit = found[2]!.toLowerCase();
    return { day: unit === 'mois' ? new Date(year, month + count, today.getDate()) : addDays(today, unit.startsWith('s') ? count * 7 : count), time: minutesOf(now) };
  }
  if ((found = take(NEAR_DAY))) return { day: addDays(today, { "aujourd'hui": 0, demain: 1 }[found[1]!.toLowerCase()] ?? 2), part: found[2] };
  if ((found = take(DATE))) return ofYear(Number(found[1]), MONTHS.indexOf(found[2]!.toLowerCase()), found[3], found[4]);
  if ((found = take(SHORT_DATE))) return Number(found[2]) > 12 ? { day: null } : ofYear(Number(found[1]), Number(found[2]) - 1, found[3]);
  if ((found = take(WEEKDAY))) {
    const ahead = (DAYS.indexOf(found[1]!.toLowerCase()) - today.getDay() + 7) % 7 || (found[2] ? 7 : 0);
    return { day: addDays(today, ahead), next: () => addDays(today, ahead + 7), part: found[3] };
  }
  if ((found = take(THIS_PART))) return { day: today, part: found[1] };
  if ((found = take(DAY_OF_MONTH))) {
    const date = Number(found[1]);
    return coming(date, dayOf(year, month, date), () => dayOf(year, month + 1, date));
  }
  return null;
}

/** The time of a sentence, in minutes: undefined when it says none, null when no day has it. */
function takeTime(take: Take, part: string | undefined): number | null | undefined {
  const noon = take(NOON);
  if (noon) return noon[1]!.toLowerCase() === 'midi' ? 12 * HOUR : 0;
  const found = take(TIME);
  if (!found) return part ? PARTS[part.toLowerCase()] : undefined;
  const [hour, end] = [Number(found[1]), found[2]?.toLowerCase()];
  const minute = end === 'et demie' ? 30 : end === 'et quart' ? 15 : Number(end ?? 0);
  if (hour > 23 || minute > 59) return null;
  const half = (found[3] ?? part)?.toLowerCase();
  return (hour < 12 && (half === 'soir' || half === 'après-midi') ? hour + 12 : hour) * HOUR + minute;
}

/** The most of a copied text a reminder takes. */
const COPIED = 200;

/** A copied text as a sentence for a reminder: on one line, and not too long. */
export const copiedSentence = (text: string): string => text.slice(0, COPIED * 10).replace(/\s+/g, ' ').trim().slice(0, COPIED).trim();

/** The moment of a sentence and its text; null without a moment, or when it is already over. */
export function readReminder(typed: string, now: Date): ReadReminder | null {
  const original = typed.normalize('NFC').replace(/\s+/g, ' ');
  let sentence = plain(original);
  let left = original;
  const take: Take = (pattern) => {
    const found = pattern.exec(sentence);
    if (!found) return null;
    const cut = (text: string) => `${text.slice(0, found.index)}\0${text.slice(found.index + found[0].length)}`;
    [sentence, left] = [cut(sentence), cut(left)];
    return found;
  };
  const again = takeRepeat(take);
  const answer = (at: Date, repeat = again && startingOn(again.repeat, at)): ReadReminder | null =>
    at > now ? { text: cleanText(left), at, ...repeat && { repeat } } : null;

  const one = take(IN_ONE);
  const hours = one ? null : take(IN_HOURS);
  const minutes = one || hours ? null : take(IN_MINUTES);
  const length = one ? LENGTHS[one[1]!.toLowerCase()]! : hours ? Number(hours[1]) * HOUR + Number(hours[2] ?? 0) : minutes && Number(minutes[1]);
  if (length !== null) return answer(new Date(now.getTime() + length * 60_000));

  // What comes back on the 31st is on the last day of the shorter months.
  const monthly = again?.repeat.unit === 'month' || again?.repeat.unit === 'year';
  const said = takeDay(take, now, monthly ? dayOfMonth : calendarDay);
  const saidTime = takeTime(take, said?.part ?? again?.part);
  if (said?.day === null || saidTime === null || !(said || again || saidTime !== undefined)) return null;
  const time = saidTime ?? said?.time;
  const at = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, time ?? MORNING);
  const day = said?.day ?? addDays(now, 0);

  if (again) {
    const { repeat, month = day.getMonth() } = again;
    if (repeat.unit === 'minute' && !said && time === undefined) return answer(nextAfter(repeat, now, now));
    const start = repeat.date === undefined ? day : dayOfMonth(day.getFullYear(), month, repeat.date);
    if (!start) return null;
    const whole = startingOn(repeat, start, said?.date);
    const first = at(start);
    // The first one is the nearest, even for "one Monday in two".
    if (first > now && (whole.days?.includes(first.getDay()) ?? true)) return answer(first, whole);
    return answer(nextAfter(whole.unit === 'minute' ? whole : { ...whole, every: 1 }, first, now), whole);
  }
  const first = at(day);
  if (first > now) return answer(first);
  const second = said ? said.next?.() : addDays(now, 1);
  return second ? answer(at(second)) : null;
}

/** What is left around the moments taken out: neither the words that led to them, nor "rappelle-moi de". */
function cleanText(left: string): string {
  const text = left.replace(/^\s*(?:rappelle[- ]moi|rappel)\s*(?:de\s|d['’]|que\s|qu['’]|:)?/i, '')
    .replaceAll('\0', ' ').replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '');
  return text ? text[0]!.toLocaleUpperCase() + text.slice(1) : 'Rappel';
}

const midnight = (date: Date): number => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

/** "Aujourd’hui à 15:00", "Lundi à 09:00", "3 janvier à 09:00". */
export function whenText(at: Date, now: Date): string {
  const days = Math.round((midnight(at) - midnight(now)) / 86_400_000);
  const near = ({ [-1]: 'Hier', 0: 'Aujourd’hui', 1: 'Demain' } as Record<number, string>)[days];
  const name = DAYS[at.getDay()]!;
  const date = `${dateText(at.getDate(), at.getMonth())}${at.getFullYear() === now.getFullYear() ? '' : ` ${at.getFullYear()}`}`;
  return `${near ?? (days > 1 && days < 7 ? name[0]!.toUpperCase() + name.slice(1) : date)} à ${timeText(minutesOf(at))}`;
}

/** "dans 20 min", "dans 2 h 05", "dans 3 jours". */
export function untilText(at: Date, now: Date): string {
  const minutes = Math.max(1, Math.ceil((at.getTime() - now.getTime()) / 60_000));
  if (minutes < HOUR) return `dans ${minutes} min`;
  const days = Math.round((midnight(at) - midnight(now)) / 86_400_000);
  if (minutes >= 24 * HOUR && days > 1) return `dans ${days} jours`;
  const rest = minutes % HOUR;
  return `dans ${Math.floor(minutes / HOUR)} h${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}
