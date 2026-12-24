import { computed, signal } from 'gnome-extension-framework/runtime';
import { names, wordsOf } from './search-text.ts';

/** Something the search found. */
export interface SearchResult {
  /** Unique in its source. */
  readonly key: string;
  readonly title: string;
  readonly detail: string;
  /** A Gio icon. */
  readonly icon: unknown;
  /** A symbolic icon is drawn smaller than the one of an application. */
  readonly symbolic?: boolean;
  readonly run: () => void;
}

/** One kind of results. */
export interface SearchSource {
  readonly title: string;
  readonly limit: number;
  /** Always before or after the others. */
  readonly place?: 'first' | 'last';
  /** Gives the results, the best first; without a word, the ones worth showing at once. */
  find(words: readonly string[], query: string): readonly SearchResult[];
}

export interface SearchSection {
  readonly title: string;
  readonly results: readonly SearchResult[];
}

/** The kinds in their order, but those whose first result is found by its name come before the others. */
function rank({ place }: SearchSource, [best]: readonly SearchResult[], words: readonly string[]): number {
  if (place) return place === 'first' ? 0 : 3;
  return best && names(best.title, words) ? 1 : 2;
}

/** What is typed, what it finds, and the line the keys are on. */
export class SearchList {
  readonly query = signal('');
  private readonly selected = signal(0);

  constructor(private readonly sources: readonly SearchSource[]) {}

  readonly sections = computed<readonly SearchSection[]>(() => {
    const query = this.query.get().trim();
    const words = wordsOf(query);
    return this.sources.map((source, index) => {
      const results = source.find(words, query).slice(0, source.limit).map((result) => ({ ...result, key: `${index}:${result.key}` }));
      return { title: source.title, results, rank: rank(source, results, words) };
    }).filter(({ results }) => results.length > 0).sort((a, b) => a.rank - b.rank);
  });
  private readonly results = computed(() => this.sections.get().flatMap(({ results }) => results));
  readonly current = computed<SearchResult | null>(() => {
    const results = this.results.get();
    return results[Math.min(this.selected.get(), results.length - 1)] ?? null;
  });

  type(query: string): void {
    this.query.set(query);
    this.selected.set(0);
  }

  /** Selects the next (1) or the previous (-1) line, from one end to the other. */
  move(step: number): void {
    const { length } = this.results.get();
    if (length) this.selected.set((Math.min(this.selected.get(), length - 1) + step + length) % length);
  }
}
