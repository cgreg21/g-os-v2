import { checkCompatibility, G_OS_VERSION } from './contract.ts';
import { compareVersionStrings } from 'gnome-extension-framework/runtime';
import type { AddedChoice } from './collections.ts';
import type { StoredWidget, WidgetStore } from './store.ts';

export type WidgetOrigin = 'bundled' | 'user';

export interface CatalogEntry extends StoredWidget {
  readonly origin: WidgetOrigin;
  /** What the user added to its options, by option (`collections.ts`). */
  readonly added?: Readonly<Record<string, readonly AddedChoice[]>>;
}

export interface CatalogError {
  readonly id: string;
  readonly message: string;
}

export interface Catalog {
  readonly entries: ReadonlyMap<string, CatalogEntry>;
  readonly errors: readonly CatalogError[];
}

/**
 * Builds the widget catalog from the widgets bundled with g-os (installed from widgets.lock.json at build time)
 * and the widgets the user installed. For each id, the highest compatible version wins, so a user can install a
 * newer release of a bundled widget and drop back to the bundled one by uninstalling it. Incompatible versions
 * are reported, not loaded.
 */
export function buildCatalog(sources: readonly { origin: WidgetOrigin; store: WidgetStore }[], hostVersion = G_OS_VERSION): Catalog {
  const entries = new Map<string, CatalogEntry>();
  const errors: CatalogError[] = [];
  const rejected = new Map<string, string>();
  for (const { origin, store } of sources) {
    const listed = store.list();
    errors.push(...listed.errors);
    for (const widget of listed.widgets) {
      const compatibility = checkCompatibility(widget.manifest, hostVersion);
      if (!compatibility.compatible) {
        rejected.set(widget.manifest.id, `${widget.manifest.name} ${widget.manifest.version} : ${compatibility.reason}`);
        continue;
      }
      const current = entries.get(widget.manifest.id);
      if (!current || compareVersionStrings(widget.manifest.version, current.manifest.version) > 0) {
        entries.set(widget.manifest.id, { ...widget, origin });
      }
    }
  }
  for (const [id, message] of rejected) {
    if (!entries.has(id)) errors.push({ id, message });
  }
  return { entries, errors };
}
