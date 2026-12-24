import type Gio from 'gi://Gio';
import { Component, input, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import { mountShellView, registerShellComponent } from 'gnome-extension-framework/ui';
import { MenuGauge, type GaugeState } from '../../panel/components/menu-gauge.ts';
import type { DetailRow } from '../models/detail-rows.ts';

registerShellComponent(MenuGauge);

/** The details of a widget: large rings, wide values, then lines on cards. */
@Component({ selector: 'g-os-detail-list', templateUrl: './detail-list.gtpl' })
export class DetailList {
  readonly rows = input.required<ReadonlySignal<readonly DetailRow[]>>();
  readonly icon = input.required<(name: string) => Gio.Icon>();

  of(shape: DetailRow['shape']): readonly DetailRow[] {
    return this.rows().get().filter((row) => row.shape === shape);
  }

  /** The cards, in the order in which their lines come. */
  groups() {
    const lines = this.of('line');
    return [...new Set(lines.map(({ group }) => group))].map((title) => ({ title, rows: lines.filter(({ group }) => group === title) }));
  }

  gauge({ level, icon, warns }: DetailRow): GaugeState {
    return { level, warns, icon: this.icon()(icon) };
  }
}

/** Mounts the list; destroying its actor destroys the view. */
export function createDetailList(inputs: { rows: ReadonlySignal<readonly DetailRow[]>; icon: (name: string) => Gio.Icon }) {
  return mountShellView(DetailList, inputs).view.node;
}
