import type Gio from 'gi://Gio';
import { Component, input, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import type { DetailRow } from '../models/detail-rows.ts';

/** The width of the lines without their icon, in pixels. */
const TEXT_WIDTH = 260;

/** The lines of the details of a widget: an icon, a name with its value, what is said about it and its level. */
@Component({ selector: 'g-os-detail-list', templateUrl: './detail-list.gtpl' })
export class DetailList {
  readonly rows = input.required<ReadonlySignal<readonly DetailRow[]>>();
  readonly icon = input.required<(name: string) => Gio.Icon>();
  readonly textWidth = TEXT_WIDTH;

  filled(level: number): number {
    return Math.round(Math.max(0, Math.min(100, level)) / 100 * TEXT_WIDTH);
  }
}

/** Mounts the list; destroying its actor destroys the view. */
export function createDetailList(inputs: { rows: ReadonlySignal<readonly DetailRow[]>; icon: (name: string) => Gio.Icon }) {
  return mountShellView(DetailList, inputs).view.node;
}
