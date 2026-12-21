import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { LifecycleScope } from 'gnome-extension-framework/runtime';
import { cellSize, widgetGridPlacement, widgetMinimumCells, type Area, type WidgetInstance } from '../models/instances.ts';
import {
  anchorPoint, fitAnchor, nearestAnchor, resizeRect, snapAnchor, storeAnchorPoint, storedAnchorPoint,
  type Handle, type Point, type Rect,
} from '../models/desktop-geometry.ts';
import { appear, disappear, settle } from '../../common/services/motion.ts';

/** The size of the invisible zones that resize a widget, on its edges and corners. */
const HANDLE_SIZE = 12;
const ANCHOR_SIZE = 10;
const CLOSE_SIZE = 22;
/** The eight resize zones: x and y direction of each, -1 for the left or top edge, 1 for the right or bottom edge. */
const HANDLES: readonly Handle[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** A desktop widget in layout editing mode. `commit` saves changes and returns false when they are refused. */
export interface EditedWidget {
  readonly actor: St.Widget;
  readonly instance: WidgetInstance;
  readonly area: Area;
  readonly grid: number;
  readonly minimum: { width?: number; height?: number } | undefined;
  readonly foreground: boolean;
  readonly commit: (changes: Partial<WidgetInstance>) => boolean;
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
 * Layout editing of one desktop widget, drawn in the style of macOS: a thin outline, resize zones on its edges and
 * corners that light up under the pointer, a round "−" button in the top-left corner to remove it, and a small
 * anchor point. Dragging the widget by any part of it moves it, snapped to the grid and to the centre lines of the
 * work area; the change is saved when the button is released. The layer fades in and out with the editing mode.
 */
export function attachDesktopEditor(widget: EditedWidget, lifecycle: LifecycleScope): DesktopEditorHandle {
  const { actor, foreground } = widget;
  const cell = cellSize(widget.grid);
  let area = widget.area;
  let size = { width: area.width, height: area.height };
  let current = widget.instance;
  let cancelTracking: (() => void) | null = null;

  const outline = new St.Widget({ reactive: false, style_class: 'g-os-edit-outline' });
  const handles = HANDLES.map(() => new St.Widget({ reactive: true, track_hover: true, style_class: 'g-os-edit-handle' }));
  const anchorTarget = new St.Widget({ reactive: true, track_hover: true, style_class: 'g-os-edit-anchor', width: ANCHOR_SIZE, height: ANCHOR_SIZE });
  const closeButton = new St.Button({ reactive: true, can_focus: true, track_hover: true, label: '\u2212', style_class: 'g-os-edit-close', width: CLOSE_SIZE, height: CLOSE_SIZE });

  const overlay = new St.Widget({ reactive: false, opacity: 0 });
  overlay.add_child(outline);
  for (const handle of handles) overlay.add_child(handle);
  overlay.add_child(anchorTarget);
  overlay.add_child(closeButton);
  if (foreground) Main.layoutManager.addChrome(overlay, { trackFullscreen: true });
  else (actor.get_parent() as any)?.add_child(overlay);
  appear(overlay);

  /** Positions the actor, its outline, resize zones and anchor point for a rectangle relative to the work area. */
  const place = (rect: Rect): void => {
    const x = area.x + rect.x;
    const y = area.y + rect.y;
    // A widget that was gliding to its place stops there, so the layer and the actor agree.
    settle(actor);
    actor.set_size(rect.width, rect.height);
    actor.set_position(x, y);
    overlay.set_position(x, y);
    overlay.set_size(rect.width, rect.height);
    outline.set_size(rect.width, rect.height);
    HANDLES.forEach(([hx, hy], index) => {
      const width = hx === 0 ? rect.width - 2 * HANDLE_SIZE : HANDLE_SIZE;
      const height = hy === 0 ? rect.height - 2 * HANDLE_SIZE : HANDLE_SIZE;
      const left = hx < 0 ? 0 : hx > 0 ? rect.width - HANDLE_SIZE : HANDLE_SIZE;
      const top = hy < 0 ? 0 : hy > 0 ? rect.height - HANDLE_SIZE : HANDLE_SIZE;
      const handle = handles[index]!;
      handle.set_size(Math.max(0, width), Math.max(0, height));
      handle.set_position(Math.round(left), Math.round(top));
    });
    const point = anchorPoint({ x: 0, y: 0, width: rect.width, height: rect.height }, current.anchor ?? 'tl');
    anchorTarget.set_position(Math.round(point.x - ANCHOR_SIZE / 2), Math.round(point.y - ANCHOR_SIZE / 2));
    // Over the top-left corner, as on macOS, so it never covers a resize zone or the anchor point.
    closeButton.set_position(-Math.round(CLOSE_SIZE / 2), -Math.round(CLOSE_SIZE / 2));
    closeButton.set_size(CLOSE_SIZE, CLOSE_SIZE);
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
    if (cancelled || Object.keys(changes).length === 0) {
      place(rectOf(current));
      return;
    }
    if (!widget.commit(changes))
      place(rectOf(current));
  };

  /** Dragging the widget by any part of its surface: its anchor point follows the pointer, snapped. */
  actor.reactive = true;
  actor.connect('button-press-event', (_actor: unknown, event: any) => {
    if (event.get_button() !== 1 || cancelTracking)
      return Clutter.EVENT_PROPAGATE;
    const [px = 0, py = 0] = event.get_coords();
    const start = relative({ x: px, y: py });
    const origin = storedAnchorPoint({
      column: current.column, row: current.row, offsetX: current.offsetX ?? 0, offsetY: current.offsetY ?? 0,
    }, cell);
    const dims = rectOf(current);
    let changes: Partial<WidgetInstance> = {};
    cancelTracking = trackPointer((pointer) => {
      const target = relative(pointer);
      const point = fitAnchor(snapAnchor({
        x: origin.x + target.x - start.x,
        y: origin.y + target.y - start.y,
      }, size, cell), dims.width, dims.height, current.anchor ?? 'tl', size);
      changes = { ...storeAnchorPoint(point, cell) };
      preview(changes);
    }, (_point, cancelled) => finish(changes, cancelled));
    lifecycle.add(() => cancelTracking?.());
    return Clutter.EVENT_STOP;
  });

  handles.forEach((handle, index) => {
    const [hx, hy] = HANDLES[index]!;
    handle.connect('button-press-event', (_handle: unknown, event: any) => {
      if (event.get_button() !== 1 || cancelTracking)
        return Clutter.EVENT_PROPAGATE;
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
      lifecycle.add(() => cancelTracking?.());
      return Clutter.EVENT_STOP;
    });
  });

  anchorTarget.connect('button-press-event', (_target: unknown, event: any) => {
    if (event.get_button() !== 1 || cancelTracking)
      return Clutter.EVENT_PROPAGATE;
    let changes: Partial<WidgetInstance> = {};
    cancelTracking = trackPointer((pointer) => {
      // The target follows the pointer while the button is held; it snaps to an anchor point on release.
      const [overlayX = 0, overlayY = 0] = overlay.get_position();
      anchorTarget.set_position(Math.round(pointer.x - overlayX - ANCHOR_SIZE / 2),
        Math.round(pointer.y - overlayY - ANCHOR_SIZE / 2));
    }, (pointer, cancelled) => {
      if (cancelled) {
        finish({}, true);
        return;
      }
      const rect = rectOf(current);
      const anchor = nearestAnchor(relative(pointer), rect);
      if (anchor === (current.anchor ?? 'tl')) {
        finish({}, false);
        return;
      }
      // The widget stays where it is: only the point it is measured from changes.
      finish({ anchor, ...storeAnchorPoint(anchorPoint(rect, anchor), cell) }, false);
    });
    lifecycle.add(() => cancelTracking?.());
    return Clutter.EVENT_STOP;
  });

  closeButton.connect('clicked', () => {
    if (cancelTracking) return;
    if (!widget.remove()) Main.notifyError('Suppression impossible', 'Les réglages des widgets ne sont pas modifiables.');
  });

  place(rectOf(current));
  lifecycle.add(() => {
    cancelTracking?.();
    // The layer fades out with its widget's place, then leaves the stage.
    const leave = (): void => {
      if (foreground) Main.layoutManager.removeChrome(overlay);
      else overlay.get_parent()?.remove_child(overlay);
      overlay.destroy();
    };
    if (overlay.get_stage()) disappear(overlay, leave);
    else leave();
  });

  return {
    update(instance, next) {
      if (cancelTracking) return;
      current = instance;
      if (next.x !== area.x || next.y !== area.y || next.width !== area.width || next.height !== area.height) {
        area = next;
        size = { width: area.width, height: area.height };
      }
      place(rectOf(current));
    },
  };
}
