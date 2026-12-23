import {
  Component, effect, formatBytes, GosUtilityWidget, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {
  STORAGE_LOADING, STORAGE_UNAVAILABLE, storageView, type DiskStats, type StorageView,
} from './storage-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface StorageConfig {
  readonly path: string;
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

const RING_SIZE = 84;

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
    topText: STORAGE_LOADING, valueText: STORAGE_LOADING, ring: 0, ringLabel: '…', totalText: '', pathText: '', full: false,
  });
  private readonly ring = signal<Ring | null>(null);
  readonly refs = {
    ring: (host: {add_child(child: unknown): void}) => {
      const ring = (this.context().api as unknown as {progressRing(size: number): Ring}).progressRing(RING_SIZE);
      host.add_child(ring.actor);
      this.ring.set(ring);
    },
  };
  private pending = false;
  private closed = false;

  onInit(): void {
    const {api, config} = this.context();
    api.onCleanup(() => { this.closed = true; });
    api.every(config.interval * 1000, () => this.update());
    effect(() => this.ring.get()?.setValue(this.view.get().ring, this.view.get().ringLabel));
    this.update();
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
    }).catch(() => {
      if (this.closed) return;
      this.view.set({...this.view.get(), topText: STORAGE_UNAVAILABLE, valueText: STORAGE_UNAVAILABLE, ringLabel: '—'});
    }).finally(() => { this.pending = false; });
  }
}
