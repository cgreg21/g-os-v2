import St from 'gi://St';
import type { WidgetInstance } from '../../widget-system/models/instances.ts';
import { widgetLayoutId } from '../models/panel-layout.ts';
import { attachLayoutItem, reloadLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';

/** Vertical room a top bar widget leaves around itself, in pixels, on each side of the bar's height. */
const ITEM_MARGIN = 2;

/**
 * Sizes a top bar item to the bar height. A widget that is taller than the bar is scaled down to it, and the item
 * takes the scaled width, so a widget made for the desktop still fits in the bar. Keeps fitting when its
 * own size changes.
 */
function fitToBar(item: any, child: any, height: number): void {
  const fit = () => {
    child.set_scale(1, 1);
    child.set_size(-1, -1);
    const [, measuredWidth] = child.get_preferred_width(-1);
    // A widget that draws without a natural size (a canvas) takes a square of the bar height.
    const [, measuredHeight] = child.get_preferred_height(Math.max(1, measuredWidth));
    const contentHeight = measuredHeight > 0 ? measuredHeight : height;
    const width = measuredWidth > 0 ? measuredWidth : contentHeight;
    const scale = Math.min(1, height / contentHeight);
    child.set_size(width, contentHeight);
    child.set_pivot_point(0, 0);
    child.set_scale(scale, scale);
    child.set_position(0, (height - contentHeight * scale) / 2);
    item.set_size(Math.ceil(width * scale), height);
  };
  child.connect('notify::width', fit);
  child.connect('notify::height', fit);
  fit();
}

/** A top bar widget placed in the bar: its item, its layout id and the settings it was built with. */
export interface TopbarWidgetButton {
  readonly item: St.Widget;
  readonly layoutId: string;
  readonly key: string;
}

/** What makes a top bar widget be built again: the bar height and its configuration. */
function keyOf(instance: WidgetInstance, height: number): string {
  return `${height}:${JSON.stringify(instance.config ?? {})}`;
}

function removeTopbarWidget(bar: PanelBar, instanceId: string): void {
  const button = bar.widgetButtons.get(instanceId);
  if (!button) return;
  bar.items.delete(button.layoutId);
  bar.widgetButtons.delete(instanceId);
  // Destroying the item also releases its drag source and the widget's view, which is its child.
  button.item.destroy();
}

/**
 * Brings the top bar widgets of one monitor in line with the instances: a widget is created when it is enabled
 * on this monitor, rebuilt when its configuration or the bar height changes, and removed when it goes away.
 * Each one is a layout item of the bar, so it can be dragged between the zones like the other items.
 */
export function syncTopbarWidgets(bar: PanelBar): void {
  if (!bar.zones) return;
  const { factory, instances, settings } = bar.deps;
  const height = settings.int('panel-height');
  const itemHeight = Math.max(1, height - ITEM_MARGIN * 2);
  const wanted = instances.instances.get().filter((instance) =>
    instance.enabled && instance.target === 'topbar' && instance.monitor === bar.screen.id);
  let changed = false;
  for (const [instanceId, button] of [...bar.widgetButtons]) {
    const instance = wanted.find((value) => value.id === instanceId);
    if (instance && button.key === keyOf(instance, height)) continue;
    removeTopbarWidget(bar, instanceId);
    changed = true;
  }
  for (const instance of wanted) {
    if (bar.widgetButtons.has(instance.id)) continue;
    const view = factory.create(instance, bar.screen as unknown as Record<string, unknown>,
      { screen: bar.screen, barHeight: itemHeight });
    // The widget's module may still be loading: the bar is synced again when the catalog changes.
    if (!view) continue;
    const item = new St.Widget({ reactive: true, clip_to_allocation: true });
    item.add_child(view.actor);
    fitToBar(item, view.actor as any, itemHeight);
    const layoutId = widgetLayoutId(instance.id);
    bar.items.set(layoutId, item);
    bar.widgetButtons.set(instance.id, { item, layoutId, key: keyOf(instance, height) });
    attachLayoutItem(bar, layoutId, item);
    changed = true;
  }
  if (changed) reloadLayout(bar);
}
