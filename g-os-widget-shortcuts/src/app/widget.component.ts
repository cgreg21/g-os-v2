import { Component, computed, effect, GosUtilityWidget, input, signal, type GosWidgetContext } from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import type { LaunchApi, LaunchItem } from '../../../g-os/types/launch-items.js';
import { shortcutsCompact, tileGrid, tileRows, type TileRow, type TileSize } from './shortcuts-layout.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface ShortcutsConfig {
  /** The list of the shortcuts, that g-os reads. */
  readonly launchers: string;
  readonly labels: boolean;
  readonly size: TileSize;
  readonly [key: string]: string | number | boolean;
}

/** A cell of the desktop grid and both sides of a card, in pixels. */
const CELL = 32;
const DEFAULT_COLUMNS = 10;
const DEFAULT_ROWS = 4;
const PADDING = 30;
/** The width of a view in a menu of the bar or of the Dock. */
const PANEL_WIDTH = 288;

/** The applications, the folders, the sites and the commands of the user, as tiles. */
@Component({ selector: 'g-os-shortcuts-widget', templateUrl: './widget.component.gtpl' })
export default class ShortcutsWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'shortcuts-widget';
  readonly context = input.required<GosWidgetContext<ShortcutsConfig>>();
  /** The left click only opens: the shortcuts are chosen with the right one. */
  protected readonly emptyText = 'Aucun raccourci. Pour en ajouter : clic droit, puis « Configurer ce widget ».';
  readonly items = signal<readonly LaunchItem[]>([]);
  readonly grid = computed(() => {
    const { labels, size } = this.context().config;
    const [width, height] = this.isPanel() ? [PANEL_WIDTH, null] : [this.cells('columns', DEFAULT_COLUMNS), this.cells('rows', DEFAULT_ROWS) - PADDING];
    return tileGrid(this.items().length, size, labels, width - PADDING, height);
  });

  onInit(): void {
    const { api, config } = this.context();
    const { compact, compactFormat } = api as unknown as CompactApi;
    (api as unknown as LaunchApi).watchLaunchItems(config.launchers, (items) => this.items.set(items));
    if (compactFormat) effect(() => compact(shortcutsCompact(this.items(), compactFormat)));
  }

  private cells(side: 'columns' | 'rows', usual: number): number {
    return (Number(this.context().instance[side]) || usual) * CELL;
  }

  /** In a menu of the bar or of the Dock, the height follows the content. */
  private isPanel(): boolean {
    return Boolean((this.context().raw as { panel?: boolean }).panel);
  }

  rows(): TileRow[] {
    return tileRows(this.items(), this.grid());
  }

  hasLabels(): boolean {
    return this.context().config.labels;
  }
}
