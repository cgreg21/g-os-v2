import { computed, signal } from 'gnome-extension-framework/runtime';
import type { CatalogEntry } from './catalog.ts';
import { categoryOf, presentCategories } from './categories.ts';
import { previewPath, TOPBAR_PREVIEW } from './previews.ts';
import type { WidgetTarget } from './targets.ts';

export const ALL_CATEGORIES = 'Tous';
const COLUMNS = 3;
/** The Dock shows the large format of a widget, the square one is a dock size choice. */
const DOCK_PREVIEW = 'dock/large';

const TITLES: Record<WidgetTarget, string> = {
  desktop: 'Ajouter un widget',
  topbar: 'Ajouter un widget à la barre',
  dock: 'Ajouter un widget au Dock',
};

/** One line of tiles. Its key changes with its widgets and with the target, whose captures differ. */
interface GalleryRow {
  readonly key: string;
  readonly entries: readonly CatalogEntry[];
}

/** What an open gallery shows: the widgets of a target, filtered by category and by text. */
export class GalleryState {
  readonly targets: readonly { readonly key: WidgetTarget; readonly label: string }[] = [
    { key: 'desktop', label: 'Bureau' }, { key: 'topbar', label: 'Barre' }, { key: 'dock', label: 'Dock' },
  ];
  readonly target;
  readonly category = signal(ALL_CATEGORIES);
  readonly query = signal('');

  readonly title = computed(() => TITLES[this.target.get()]);
  /** The widgets that declare the target. */
  private readonly available = computed(() => this.entries().filter((entry) => entry.manifest.targets.includes(this.target.get())));
  /** All the widgets, then the categories that have widgets on this target. */
  readonly categories = computed(() =>
    [ALL_CATEGORIES, ...presentCategories(this.available().map((entry) => categoryOf(entry.manifest.category)))]);
  /** The widgets that match the category and the search, sorted by name, in lines. */
  readonly rows = computed<readonly GalleryRow[]>(() => {
    const category = this.category.get();
    const query = this.query.get().trim().toLowerCase();
    const matching = this.available()
      .filter((entry) => category === ALL_CATEGORIES || categoryOf(entry.manifest.category) === category)
      .filter((entry) => `${entry.manifest.name} ${entry.manifest.description ?? ''}`.toLowerCase().includes(query))
      .sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
    const rows: GalleryRow[] = [];
    for (let index = 0; index < matching.length; index += COLUMNS) {
      const entries = matching.slice(index, index + COLUMNS);
      rows.push({ key: [this.target.get(), ...entries.map((entry) => entry.manifest.id)].join(' '), entries });
    }
    return rows;
  }, { equal: (a, b) => a.length === b.length && a.every((row, index) => row.key === b[index].key
    && row.entries.every((entry, column) => entry === b[index].entries[column])) });
  /** An empty state says what to do next (HIG placeholder). */
  readonly hint = computed(() => (this.query.get().trim() ? 'Essayez un autre terme de recherche.' : 'Choisissez une autre catégorie ou un autre emplacement.'));

  constructor(private readonly entries: () => readonly CatalogEntry[], target: WidgetTarget) {
    this.target = signal<WidgetTarget>(target);
  }

  pickTarget(target: WidgetTarget): void {
    if (target === this.target.get()) return;
    this.target.set(target);
    this.category.set(ALL_CATEGORIES);
  }

  /** The capture of a tile, if the widget has one: the dock format on the Dock, the default size on the Desktop. */
  preview({ manifest, directory }: CatalogEntry): string {
    const target = this.target.get();
    const size = manifest.size ?? { columns: 7, rows: 4 };
    const path = previewPath(manifest, target === 'dock' ? DOCK_PREVIEW : target === 'topbar' ? TOPBAR_PREVIEW : `desktop/${size.columns}x${size.rows}`);
    return path ? `${directory}/${path}` : '';
  }
}
