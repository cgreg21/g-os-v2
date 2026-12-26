import type St from 'gi://St';
import { slideFrom } from '../../common/services/slide-from.ts';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { LifecycleScope } from 'gnome-extension-framework/runtime';
import { mountShellView, appear, disappear, settle } from 'gnome-extension-framework/ui';
import { DesktopEditorLayer } from '../components/desktop-editor-layer.ts';
import { cellSize, widgetGridPlacement, widgetMinimumCells, type Area, type WidgetInstance } from '../models/instances.ts';
import {
  anchorPoint, fitAnchor, nearestAnchor, resizeRect, snapAnchor, storeAnchorPoint, storedAnchorPoint,
  type Handle, type Point, type Rect,
} from '../models/desktop-geometry.ts';

/** A desktop widget in layout editing mode. `commit` saves changes and returns false when they are refused. */
export interface EditedWidget {
  readonly actor: St.Widget;
  /** The icon in place of a widget without data: moved with it, and by it. */
  readonly standIn: St.Widget;
  readonly instance: WidgetInstance;
  readonly area: Area;
  readonly grid: number;
  readonly minimum: { width?: number; height?: number } | undefined;
  readonly foreground: boolean;
  readonly commit: (changes: Partial<WidgetInstance>) => boolean;
  /** The widget under the pointer that this one would be stacked with, and its place; null out of the middle of a widget. */
  readonly stackTarget: (pointer: Point) => { id: string; placement: Area } | null;
  readonly stack: (onto: string) => boolean;
  /** Removes the instance from the desktop; returns false when the settings refuse the change. */
  readonly remove: () => boolean;
}

/** The editing layer of a widget, kept in step with its stored placement by the desktop service. */
export interface DesktopEditorHandle {
  /** Places the layer again for a stored instance in a work area. Ignored while the user drags the widget. */
  update(instance: WidgetInstance, area: Area): void;
}

/**
 * Follows the pointer until its button is released (commit) or Escape is pressed (cancel), whatever actor is
 * under it. Returns a function that stops following without calling `end`.
 */
function trackPointer(move: (point: Point) => void, end: (point: Point, cancelled: boolean) => void): () => void {
  let id = 0;
  const stop = (): void => {
    if (id) {
      global.stage.disconnect(id);
      id = 0;
    }
  };
  id = global.stage.connect('captured-event', (_stage: unknown, event: any) => {
    switch (event.type()) {
      case Clutter.EventType.MOTION: {
        const [x = 0, y = 0] = event.get_coords();
        move({x, y});
        return Clutter.EVENT_STOP;
      }
      case Clutter.EventType.BUTTON_RELEASE: {
        stop();
        const [x = 0, y = 0] = event.get_coords();
        end({x, y}, false);
        return Clutter.EVENT_STOP;
      }
      case Clutter.EventType.KEY_PRESS:
        if (event.get_key_symbol() === Clutter.KEY_Escape) {
          stop();
          const [x = 0, y = 0] = global.get_pointer();
          end({x, y}, true);
          return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
      default:
        return Clutter.EVENT_PROPAGATE;
    }
  });
  return stop;
}

/**
 * Layout editing of one desktop widget. Dragging the widget by any part of it moves it, snapped to the grid and to
 * the centre lines of the work area; the change is saved when the button is released. `DesktopEditorLayer` shows the
 * resize zones, the anchor point and the button that removes the widget; it fades in and out with the editing mode.
 */
export function attachDesktopEditor(widget: EditedWidget, lifecycle: LifecycleScope): DesktopEditorHandle {
  const { actor, standIn, foreground } = widget;
  const cell = cellSize(widget.grid);
  let area = widget.area;
  let size = { width: area.width, height: area.height };
  /** The instance as it is saved, and as it is being edited. */
  let saved = widget.instance;
  let current = saved;
  let cancelTracking: (() => void) | null = null;

  /** Starts a drag on the main button, unless one is under way. */
  const press = (event: any, start: () => void): boolean => {
    if (event.get_button() !== 1 || cancelTracking)
      return Clutter.EVENT_PROPAGATE;
    start();
    return Clutter.EVENT_STOP;
  };
  const view = mountShellView(DesktopEditorLayer, {
    onResize: (handle: Handle, event: unknown) => press(event, () => startResize(handle)),
    onAnchor: (event: unknown) => press(event, startAnchor),
    onClose: () => {
      if (cancelTracking) return;
      if (!widget.remove()) Main.notifyError('Suppression impossible', 'Les réglages des widgets ne sont pas modifiables.');
    },
  });
  const layer = view.instance;
  const overlay = view.view.node as St.Widget;
  for (const added of [standIn, overlay]) {
    if (foreground) Main.layoutManager.addChrome(added, { trackFullscreen: true });
    else actor.get_parent()?.add_child(added);
  }
  appear(overlay);

  /** Positions the actor and its editing layer for a rectangle relative to the work area. */
  const place = (rect: Rect): void => {
    const x = area.x + rect.x;
    const y = area.y + rect.y;
    // A widget that was gliding to its place stops there, so the layer and the actor agree.
    settle(actor);
    for (const shape of [actor, standIn]) {
      shape.set_size(rect.width, rect.height);
      shape.set_position(x, y);
    }
    layer.rect.set({ x, y, width: rect.width, height: rect.height });
    layer.anchor.set(anchorPoint({ x: 0, y: 0, width: rect.width, height: rect.height }, current.anchor ?? 'tl'));
  };

  /** The rectangle of the widget as it is stored, or as it is being edited. */
  const rectOf = (instance: WidgetInstance): Rect => {
    const placement = widgetGridPlacement(instance, area, cell);
    return { x: placement.x - area.x, y: placement.y - area.y, width: placement.width, height: placement.height };
  };

  /** Relative position of the pointer, in the work area. */
  const relative = (point: Point): Point => ({ x: point.x - area.x, y: point.y - area.y });

  const preview = (changes: Partial<WidgetInstance>): void => {
    current = { ...current, ...changes };
    place(rectOf(current));
  };

  const finish = (changes: Partial<WidgetInstance>, cancelled: boolean): void => {
    cancelTracking = null;
    if (!cancelled && Object.keys(changes).length > 0 && widget.commit(changes))
      return;
    current = saved;
    place(rectOf(current));
  };

  /** Dragging the widget by any part of its surface: its anchor point follows the pointer, snapped. */
  const startMove = (_actor: unknown, event: any): boolean => press(event, () => {
    const [px = 0, py = 0] = event.get_coords();
    const start = relative({ x: px, y: py });
    const origin = storedAnchorPoint({
      column: current.column, row: current.row, offsetX: current.offsetX ?? 0, offsetY: current.offsetY ?? 0,
    }, cell);
    const dims = rectOf(current);
    let changes: Partial<WidgetInstance> = {};
    let onto: string | null = null;
    cancelTracking = trackPointer((pointer) => {
      const below = widget.stackTarget(pointer);
      onto = below?.id ?? null;
      layer.stacking.set(onto !== null);
      if (below) {
        place({ ...below.placement, x: below.placement.x - area.x, y: below.placement.y - area.y });
        return;
      }
      const target = relative(pointer);
      const point = fitAnchor(snapAnchor({
        x: origin.x + target.x - start.x,
        y: origin.y + target.y - start.y,
      }, size, cell), dims.width, dims.height, current.anchor ?? 'tl', size);
      changes = { ...storeAnchorPoint(point, cell) };
      preview(changes);
    }, (_point, cancelled) => {
      layer.stacking.set(false);
      if (onto === null || cancelled) finish(changes, cancelled);
      else if (widget.stack(onto)) cancelTracking = null;
      else finish({}, true);
    });
  });
  for (const shape of [actor, standIn]) {
    shape.reactive = true;
    shape.connect('button-press-event', startMove);
  }

  const startResize = ([hx, hy]: Handle): void => {
    const minimum = widgetMinimumCells(widget.minimum, cell);
    let changes: Partial<WidgetInstance> = {};
    cancelTracking = trackPointer((pointer) => {
      const rect = resizeRect(rectOf(current), [hx, hy], relative(pointer), cell,
        { width: minimum.columns * cell, height: minimum.rows * cell }, size);
      const columns = Math.max(1, Math.round(rect.width / cell));
      const rows = Math.max(1, Math.round(rect.height / cell));
      changes = { columns, rows, ...storeAnchorPoint(anchorPoint(rect, current.anchor ?? 'tl'), cell) };
      preview(changes);
    }, (_point, cancelled) => finish(changes, cancelled));
  };

  const startAnchor = (): void => {
    cancelTracking = trackPointer((pointer) => {
      // The point follows the pointer while the button is held; it snaps to an anchor point on release.
      const { x, y } = layer.rect();
      layer.anchor.set({ x: pointer.x - x, y: pointer.y - y });
    }, (pointer, cancelled) => {
      const rect = rectOf(current);
      const anchor = nearestAnchor(relative(pointer), rect);
      // The widget stays where it is: only the point it is measured from changes.
      const changes = anchor === (current.anchor ?? 'tl') ? {} : { anchor, ...storeAnchorPoint(anchorPoint(rect, anchor), cell) };
      finish(changes, cancelled);
    });
  };

  place(rectOf(current));
  lifecycle.add(() => {
    cancelTracking?.();
    // The layer fades out with its widget's place, then leaves the stage.
    const leave = (): void => {
      for (const added of [standIn, overlay]) {
        if (foreground) Main.layoutManager.removeChrome(added);
        else added.get_parent()?.remove_child(added);
        added.destroy();
      }
    };
    if (overlay.get_stage()) disappear(overlay, leave);
    else leave();
  });

  return {
    update(instance, next) {
      if (cancelTracking) return;
      const before = layer.rect();
      saved = current = instance;
      if (next.x !== area.x || next.y !== area.y || next.width !== area.width || next.height !== area.height) {
        area = next;
        size = { width: area.width, height: area.height };
      }
      place(rectOf(current));
      // Put somewhere else by a menu, the preferences or a change of screen, and not by the drag: it glides there.
      const { x, y } = layer.rect();
      for (const shown of [actor, standIn, overlay]) slideFrom(shown, before.x - x, before.y - y);
    },
  };
}
