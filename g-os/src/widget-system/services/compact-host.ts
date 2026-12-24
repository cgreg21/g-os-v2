import type St from 'gi://St';
import { mountShellView, registerShellComponent } from 'gnome-extension-framework/ui';
import type { CompactApi, CompactFormat, CompactView } from '../../../types/compact-view.js';
import { CompactControlView } from '../components/compact-control.ts';
import { CompactLarge } from '../components/compact-large.ts';
import { CompactLine } from '../components/compact-line.ts';
import { CompactPictureView } from '../components/compact-picture.ts';
import { CompactSquare } from '../components/compact-square.ts';

// The layouts use these two by their selector.
registerShellComponent(CompactPictureView);
registerShellComponent(CompactControlView);

export interface CompactPlace {
  readonly format: CompactFormat | null;
  /** In the Dock. */
  readonly iconSize: number;
  /** The length of the large format, in icons. */
  readonly length: number;
  /** Turns the pictures back on a vertical Dock. */
  readonly angle: number;
}

/** The compact view of one widget: made at its first `compact(view)`, then kept up to date. */
export class CompactHost implements Pick<CompactApi, 'compactFormat' | 'compact'> {
  private mounted: { readonly actor: St.Widget; show(view: CompactView): void; setZoom(zoom: number): void } | null = null;

  constructor(private readonly place: CompactPlace) {}

  get compactFormat(): CompactFormat | null {
    return this.place.format;
  }

  /** Null for a widget that draws itself. */
  get actor(): St.Widget | null {
    return this.mounted?.actor ?? null;
  }

  compact(view: CompactView): void {
    this.mounted ??= this.mount();
    this.mounted.show(view);
  }

  /** Draws the view this many times larger, from 1 to 4: the class gives the size of the `em` of its paddings. */
  setZoom(zoom: number): void {
    const { actor } = this;
    if (!actor) return;
    for (const other of [2, 3, 4]) {
      if (other === zoom) actor.add_style_class_name(`g-os-compact-zoom-${other}`);
      else actor.remove_style_class_name(`g-os-compact-zoom-${other}`);
    }
    this.mounted?.setZoom(zoom);
  }

  private mount() {
    const { format, iconSize, length, angle } = this.place;
    const { instance, view } = format === 'line' ? mountShellView(CompactLine)
      : format === 'square' ? mountShellView(CompactSquare, { iconSize })
        : mountShellView(CompactLarge, { iconSize, length, angle });
    return { actor: view.node as St.Widget, show: (next: CompactView) => instance.show(next), setZoom: (zoom: number) => instance.zoom.set(zoom) };
  }
}
