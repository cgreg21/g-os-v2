import Clutter from 'gi://Clutter';
import Graphene from 'gi://Graphene';
import type { InjectionManager } from 'resource:///org/gnome/shell/extensions/extension.js';
import { ThumbnailsBox } from 'resource:///org/gnome/shell/ui/workspaceThumbnail.js';
import type { Signal } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import type { NamedWorkspace } from '../../common/models/workspace-names.ts';
import { WorkspaceCaption } from '../components/workspace-caption.ts';

/** How much wider than its picture a name can be: it stays clear of the next one. */
const EXTRA = 4;

/** Writes the names under the small workspaces of the overview, which GNOME makes again each time it opens. */
export function nameThumbnails(injections: InjectionManager, named: Signal<readonly NamedWorkspace[]>): void {
  injections.overrideMethod(ThumbnailsBox.prototype as any, 'addThumbnails', (original: any) => function (this: any, start: number, count: number) {
    original.call(this, start, count);
    for (const thumbnail of this._thumbnails.slice(-count)) {
      const name = named.get()[thumbnail.metaWorkspace.index()]?.name;
      if (name) addCaption(thumbnail, name);
    }
  } as any);
}

/** A child of the picture, so that it moves and fades with it. Only the windows are still cut at its edges. */
function addCaption(thumbnail: any, name: string): void {
  thumbnail.clip_to_allocation = false;
  thumbnail._viewport.clip_to_allocation = true;
  const caption = mountShellView(WorkspaceCaption, { name }).view.node;
  caption.add_constraint(new Clutter.BindConstraint({ source: thumbnail, coordinate: Clutter.BindCoordinate.WIDTH, offset: EXTRA }));
  caption.add_constraint(new Clutter.AlignConstraint({ source: thumbnail, align_axis: Clutter.AlignAxis.X_AXIS, factor: 0.5 }));
  caption.add_constraint(new Clutter.AlignConstraint({
    source: thumbnail, align_axis: Clutter.AlignAxis.Y_AXIS, factor: 1, pivot_point: new Graphene.Point({ x: -1, y: 0 }),
  }));
  thumbnail.add_child(caption);
}
