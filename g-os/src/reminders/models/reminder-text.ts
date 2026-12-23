import { timeText, minutesOf } from '../../common/models/day-time.ts';

/** Finds when a reminder is for in a French sentence, and writes it back. Plain data, so it can be tested with Node. */

export interface ReadReminder {
  /** What is left of the sentence once the moment is taken out. */
  readonly text: string;
  readonly at: Date;
}

const HOUR = 60;
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** What the parts of a day stand for, in minutes since midnight. */
const PARTS: Readonly<Record<string, number>> = { matin: 9 * HOUR, midi: 12 * HOUR, 'après-midi': 14 * HOUR, soir: 19 * HOUR };
/** The time of a day given without any. */
const MORNING = PARTS.matin!;
/** The lengths written with "un" or "une", in minutes. */
const LENGTHS: Readonly<Record<string, number>> = { minute: 1, "quart d'heure": 15, 'demi-heure': 30, heure: HOUR, 'heure et demie': 90 };

const PART = '(matin|midi|après-midi|soir)';
const MONTH = `(${MONTHS.join('|')})`;
/** A whole phrase: neither its start nor its end cuts a word or a number. */
const phrase = (source: string): RegExp => new RegExp(`(?<![\\p{L}\\d])${source}(?![\\p{L}\\d])`, 'iu');

const IN_ONE = phrase(`dans une? (${Object.keys(LENGTHS).sort((a, b) => b.length - a.length).join('|')})`);
const IN_HOURS = phrase('dans (\\d{1,3}) ?h(?:eures?)?(?: ?(\\d{1,2})(?: ?(?:min(?:utes?)?|mn))?)?');
const IN_MINUTES = phrase('dans (\\d{1,4}) ?(?:min(?:utes?)?|mn)');
const IN_DAYS = phrase('dans (\\d{1,3}|une?) ?(j(?:ours?)?|semaines?|mois)');
const NEAR_DAY = phrase(`(?:pour )?(aujourd'hui|après-demain|demain)(?: ${PART})?`);
const WEEKDAY = phrase(`(?:(?:pour|ce|le) )?(${DAYS.join('|')})( prochain)?(?: ${PART})?`);
const DATE = phrase(`(?:pour )?le (\\d{1,2})(?:er)? ${MONTH}(?: (\\d{4}))?(?: ${PART})?`);
const SHORT_DATE = phrase('(?:pour )?le (\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?');
const DAY_OF_MONTH = phrase('(?:pour )?le (\\d{1,2})(?:er)?(?! ?(?:h|:|/))');
const THIS_PART = phrase(`(?:pour )?(?:ce|cet) ${PART}`);
const NOON = phrase('(?:à|vers|pour) (midi|minuit)');
const TIME = phrase(`(?<!(?:de|pendant|durant) )(?:(?:à|a|vers|pour) )?(\\d{1,2}) ?(?:h(?:eures?)?|:) ?(\\d{2}|et demie|et quart)?(?: (?:du|de l')\\s?${PART})?`);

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

/** The moment of a sentence and its text; null without a moment, or when it is already over. */
export function readReminder(typed: string, now: Date): ReadReminder | null {
  const original = typed.normalize('NFC').replace(/\s+/g, ' ');
  let sentence = plain(original);
  let left = original;
  /** Finds a phrase, and takes it out. */
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const found = pattern.exec(sentence);
    if (!found) return null;
    const cut = (text: string) => `${text.slice(0, found.index)}\0${text.slice(found.index + found[0].length)}`;
    [sentence, left] = [cut(sentence), cut(left)];
    return found;
  };
  const answer = (at: Date) => at > now ? { text: cleanText(left), at } : null;
  const later = (minutes: number) => answer(new Date(now.getTime() + minutes * 60_000));

  const one = take(IN_ONE);
  if (one) return later(LENGTHS[one[1]!.toLowerCase()]!);
  const hours = take(IN_HOURS);
  if (hours) return later(Number(hours[1]) * HOUR + Number(hours[2] ?? 0));
  const minutes = take(IN_MINUTES);
  if (minutes) return later(Number(minutes[1]));

  const today = addDays(now, 0);
  let day: Date | null = null;
  /** The same day once more, when its time is over. */
  let next: ((day: Date) => Date | null) | null = null;
  let part: string | undefined;
  let time: number | null = null;
  let found: RegExpExecArray | null;
  if ((found = take(IN_DAYS))) {
    const count = Number(found[1]) || 1;
    const unit = found[2]!.toLowerCase();
    day = unit === 'mois' ? new Date(today.getFullYear(), today.getMonth() + count, today.getDate()) : addDays(today, unit.startsWith('s') ? count * 7 : count);
    time = minutesOf(now);
  } else if ((found = take(NEAR_DAY))) {
    day = addDays(today, { "aujourd'hui": 0, demain: 1 }[found[1]!.toLowerCase()] ?? 2);
    part = found[2];
  } else if ((found = take(DATE))) {
    const [date, month, year] = [Number(found[1]), MONTHS.indexOf(found[2]!.toLowerCase()), found[3]];
    day = calendarDay(Number(year ?? today.getFullYear()), month, date);
    if (!year) next = () => calendarDay(today.getFullYear() + 1, month, date);
    part = found[4];
    if (!day) return null;
  } else if ((found = take(SHORT_DATE))) {
    const [date, month, year] = [Number(found[1]), Number(found[2]) - 1, found[3]];
    day = calendarDay(Number(year ?? today.getFullYear()), month, date);
    if (!year) next = () => calendarDay(today.getFullYear() + 1, month, date);
    if (!day) return null;
  } else if ((found = take(WEEKDAY))) {
    const days = (DAYS.indexOf(found[1]!.toLowerCase()) - today.getDay() + 7) % 7;
    day = addDays(today, days || (found[2] ? 7 : 0));
    next = (passed) => addDays(passed, 7);
    part = found[3];
  } else if ((found = take(THIS_PART))) {
    day = today;
    part = found[1];
  } else if ((found = take(DAY_OF_MONTH))) {
    const date = Number(found[1]);
    day = calendarDay(today.getFullYear(), today.getMonth(), date);
    next = () => calendarDay(today.getFullYear(), today.getMonth() + 1, date);
    if (!day) return null;
  }

  if ((found = take(NOON))) time = found[1]!.toLowerCase() === 'midi' ? 12 * HOUR : 0;
  else if ((found = take(TIME))) {
    const [hour, end] = [Number(found[1]), found[2]?.toLowerCase()];
    const minute = end === 'et demie' ? 30 : end === 'et quart' ? 15 : Number(end ?? 0);
    if (hour > 23 || minute > 59) return null;
    const half = (found[3] ?? part)?.toLowerCase();
    time = (hour < 12 && (half === 'soir' || half === 'après-midi') ? hour + 12 : hour) * HOUR + minute;
  } else if (part) time = PARTS[part.toLowerCase()]!;
  if (!day && time === null) return null;

  const at = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, time ?? MORNING);
  const first = at(day ?? today);
  if (first > now) return answer(first);
  const second = day ? next?.(day) : addDays(today, 1);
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
  const date = `${at.getDate() === 1 ? '1er' : at.getDate()} ${MONTHS[at.getMonth()]}${at.getFullYear() === now.getFullYear() ? '' : ` ${at.getFullYear()}`}`;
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
