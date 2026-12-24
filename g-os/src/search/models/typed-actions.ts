/** The actions written in full in the search, in French. Plain functions, so they can be tested with Node. */

const HOUR = 60;
const LONGEST = 24 * HOUR;
const TIMER = /^minuteur\s+(?:de\s+|pour\s+)?(.+)$/i;
const IN_HOURS = /^(\d{1,2})\s*h(?:eures?)?(?:\s*(\d{1,2})\s*(?:min(?:utes?)?|mn)?)?$/i;
const IN_MINUTES = /^(\d{1,4}(?:[.,]\d)?)\s*(?:min(?:utes?)?|mn|m)?$/i;
const IN_SECONDS = /^(\d{1,4})\s*s(?:ec(?:ondes?)?)?$/i;
const REMINDER = /^rappel(?:le[- ]moi)?\s+(?:de\s+|d['’]\s*)?(.+)$/i;

/** The length of the timer that is asked for, in minutes: « minuteur 10 », « minuteur 1 h 30 »; null for anything else. */
export function timerMinutes(query: string): number | null {
  const length = TIMER.exec(query.trim())?.[1]!.trim() ?? '';
  const [hours, minutes, seconds] = [IN_HOURS.exec(length), IN_MINUTES.exec(length), IN_SECONDS.exec(length)];
  const total = hours ? Number(hours[1]) * HOUR + Number(hours[2] ?? 0) : minutes ? Number(minutes[1]!.replace(',', '.')) : seconds ? Number(seconds[1]) / 60 : 0;
  return total > 0 && total <= LONGEST ? total : null;
}

/** « 45 s », « 10 min », « 1 h 30 ». */
export function lengthText(minutes: number): string {
  const seconds = Math.round(minutes * 60);
  if (seconds < 60) return `${seconds} s`;
  const [hours, rest] = [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60)];
  if (hours) return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
  return seconds % 60 ? `${rest} min ${seconds % 60} s` : `${rest} min`;
}

/** What follows « rappel » or « rappelle-moi de »; null for anything else. */
export const reminderSentence = (query: string): string | null => REMINDER.exec(query.trim())?.[1]!.trim() ?? null;

/** The folders kept in the sidebar of Files: an address on each line, then a name if the user gave one. */
export function readBookmarks(text: string): { readonly target: string; readonly name: string }[] {
  return text.split('\n').flatMap((line) => {
    const [, target, name] = /^(\S+)(?:\s+(.*\S))?\s*$/.exec(line) ?? [];
    return target?.includes(':/') ? [{ target, name: name ?? '' }] : [];
  });
}
