import {
  Component, formatBytes, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {ProgressRingComponent} from './progress-ring.component.ts';
import {
  STORAGE_LOADING, STORAGE_UNAVAILABLE, storageView, type DiskStats, type StorageView,
} from './storage-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface StorageConfig {
  readonly path: string;
  readonly interval: number;
  readonly [key: string]: string | number | boolean;
}

@Component({
  selector: 'g-os-storage-widget',
  templateUrl: './widget.component.gtpl',
  imports: [ProgressRingComponent],
})
export default class StorageWidgetComponent {
  readonly context = input.required<GosWidgetContext<StorageConfig>>();
  readonly view = signal<StorageView>({
    topText: STORAGE_LOADING, valueText: STORAGE_LOADING, ring: 0, ringLabel: '0%', freeText: '', pathText: '',
  });
  private pending = false;
  private closed = false;

  onInit(): void {
    const {api, config} = this.context();
    api.onCleanup(() => { this.closed = true; });
    api.every(config.interval * 1000, () => this.update());
    this.update();
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isSquareDock(): boolean {
    return this.context().target === 'dock' && this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card storage-widget`;
  }

  /** Reads the disk again; a reading still in progress is not repeated. */
  update(): void {
    if (this.pending || this.closed) return;
    this.pending = true;
    const {api, config} = this.context();
    api.diskStats(config.path).then((stats) => {
      if (this.closed) return;
      const disk: DiskStats = {total: Number(stats.total), free: Number(stats.free)};
      this.view.set(storageView(disk, config.path, formatBytes));
    }).catch(() => {
      if (this.closed) return;
      this.view.set({...this.view.get(), topText: STORAGE_UNAVAILABLE, valueText: STORAGE_UNAVAILABLE});
    }).finally(() => { this.pending = false; });
  }
}
