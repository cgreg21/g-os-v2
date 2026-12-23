/** The texts ready to paste, written by the user. Plain data, so it can be tested with Node. */

export interface Snippet {
  /** What the list shows first; empty for a text that speaks for itself. */
  readonly title: string;
  readonly text: string;
}

const isSnippet = (value: unknown): value is Snippet => Boolean(value) && typeof value === 'object'
  && typeof (value as Snippet).title === 'string' && typeof (value as Snippet).text === 'string' && (value as Snippet).text.trim() !== '';

export function readSnippets(text: string): Snippet[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isSnippet).map(({ title, text }) => ({ title, text })) : [];
  } catch {
    return [];
  }
}

/** Adds a text at the end, unless it is already there. */
export const withSnippet = (snippets: readonly Snippet[], added: Snippet): readonly Snippet[] =>
  snippets.some(({ text }) => text === added.text) ? snippets : [...snippets, added];
