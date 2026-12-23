import {
  Component, effect, formatBytes, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  ringSize, STORAGE_LOADING, STORAGE_UNAVAILABLE, storageCompact, storageView, type DiskStats, type StorageView,
} from './storage-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface StorageConfig {
  readonly path: string;
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

/** A cell of the desktop grid, in pixels, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const DEFAULT_COLUMNS = 8;
const DEFAULT_ROWS = 6;
/** In a menu, in pixels. */
const PANEL_RING = 84;

/** The ring of progress of g-os. */
interface Ring {
  readonly actor: unknown;
  setValue(value: number, text: string): void;
}

@Component({selector: 'g-os-storage-widget', templateUrl: './widget.component.gtpl'})
export default class StorageWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'storage-widget';
  readonly context = input.required<GosWidgetContext<StorageConfig>>();
  readonly view = signal<StorageView>({
    valueText: STORAGE_LOADING, ring: 0, ringLabel: '…', totalText: '', pathText: '', full: false,
  });
  private readonly ring = signal<Ring | null>(null);
  readonly refs = {
    ring: (host: {add_child(child: unknown): void}) => {
      const ring = (this.context().api as unknown as {progressRing(size: number): Ring}).progressRing(this.ringSize());
      host.add_child(ring.actor);
      this.ring.set(ring);
    },
  };
  /** Until the first reading, and when the folder is not there. */
  private readonly missing = signal(true);
  private pending = false;
  private closed = false;

  onInit(): void {
    const {api, config} = this.context();
    api.onCleanup(() => { this.closed = true; });
    api.every(config.interval * 1000, () => this.update());
    effect(() => this.ring.get()?.setValue(this.view.get().ring, this.view.get().ringLabel));
    this.update();
    const {compact, compactFormat, setEmpty} = api as unknown as CompactApi;
    effect(() => setEmpty(this.missing.get()));
    if (compactFormat) effect(() => compact(storageCompact(this.view.get(), compactFormat)));
  }

  private ringSize(): number {
    const {instance, raw} = this.context();
    if ((raw as {panel?: boolean}).panel) return PANEL_RING;
    return ringSize((Number(instance.columns) || DEFAULT_COLUMNS) * CELL, (Number(instance.rows) || DEFAULT_ROWS) * CELL);
  }

  /** Reads the disk again; a reading still in progress is not repeated. */
  private update(): void {
    if (this.pending || this.closed) return;
    this.pending = true;
    const {api, config} = this.context();
    api.diskStats(config.path).then((stats) => {
      if (this.closed) return;
      const disk: DiskStats = {total: Number(stats.total), free: Number(stats.free)};
      this.view.set(storageView(disk, config.path, formatBytes));
      this.missing.set(false);
    }).catch(() => {
      if (this.closed) return;
      this.view.set({...this.view.get(), valueText: STORAGE_UNAVAILABLE, ringLabel: '—'});
      this.missing.set(true);
    }).finally(() => { this.pending = false; });
  }
}
