/** The French words of a moment, shared by what reads sentences and what writes them. */

export const HOUR = 60;
export const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** What the parts of a day stand for, in minutes since midnight. */
export const PARTS: Readonly<Record<string, number>> = { matin: 9 * HOUR, midi: 12 * HOUR, 'après-midi': 14 * HOUR, soir: 19 * HOUR };

export const PART = '(matin|midi|après-midi|soir)';
export const DAY_NAME = `(${DAYS.join('|')})`;
export const MONTH = `(${MONTHS.join('|')})`;

/** A whole phrase: neither its start nor its end cuts a word or a number. */
export const phrase = (source: string): RegExp => new RegExp(`(?<![\\p{L}\\d])${source}(?![\\p{L}\\d])`, 'iu');

/** Finds a phrase in a sentence, and takes it out. */
export type Take = (pattern: RegExp) => RegExpExecArray | null;

/** "1er janvier", "5 mars". */
export const dateText = (date: number, month: number): string => `${dayText(date)} ${MONTHS[month]}`;
export const dayText = (date: number): string => date === 1 ? '1er' : String(date);
