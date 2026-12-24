/** How a search reads texts. Plain functions, so they can be tested with Node. */

/** Without accents or capitals: « telech » finds « Téléchargements ». */
export const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const wordsOf = (query: string): string[] => plain(query).split(/\s+/).filter(Boolean);

/** How well a text answers the words of a search: 0 when one is missing, more when they begin the text or its words. */
export function score(text: string, words: readonly string[]): number {
  const whole = plain(text);
  let total = 0;
  for (const word of words) {
    const at = whole.indexOf(word);
    if (at < 0) return 0;
    if (at === 0) total += 3;
    else total += new RegExp(`[^\\p{L}\\p{N}]${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(whole) ? 2 : 1;
  }
  return total;
}

/** Whether every word begins a word of the text: what is found by its name, not by a keyword or in the middle of a word. */
export const names = (text: string, words: readonly string[]): boolean =>
  words.length > 0 && words.every((word) => score(text, [word]) > 1);

/** The items that hold every word, the best ones first; equal ones keep their order. */
export function matching<T>(items: readonly T[], words: readonly string[], textOf: (item: T) => string): T[] {
  if (!words.length) return [];
  return items.map((item) => ({ item, points: score(textOf(item), words) })).filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points).map(({ item }) => item);
}

const NUMBERS = /^[\d\s.,+\-*×÷/^%()!√π]+$/;
const FUNCTION = /^[\d\s.,+\-*×÷/^%()]*[a-z]{2,6}\(.*\d.*\)/i;
const CONVERSION = /^[\d.,\s]+\p{L}[^\s]*\s+(en|vers)\s+\S+$/iu;
const LONGEST = 200;

/** The calculation a search holds, as GNOME Calculator reads it; null for words. */
export function expressionOf(query: string): string | null {
  const text = query.trim().replace(/%\s*de\s+/gi, '% * ').replace(/(\d)\s*x\s*(?=\d)/gi, '$1×').replace(/=$/, '').trim();
  if (text.length > LONGEST || !/\d/.test(text)) return null;
  if (CONVERSION.test(text)) return text.replace(/\s+vers\s+/i, ' en ');
  if (FUNCTION.test(text)) return text;
  // A number alone, even a negative one, has nothing to calculate.
  return NUMBERS.test(text) && /[+\-*×÷/^%!√]/.test(text.replace(/^[+-]/, '')) ? text : null;
}
