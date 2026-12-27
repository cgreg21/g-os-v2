import St from 'gi://St';
import type { Screen } from '../../core/services/screens-service.ts';
import type { WidgetInstance } from '../../widget-system/models/instances.ts';
import { attachWidgetDetails } from '../../widget-details/services/widget-details-menu.ts';
import { widgetLayoutId } from '../models/panel-layout.ts';
import { BarFitLayout } from './bar-fit-layout.ts';
import { attachLayoutItem, reloadLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';

/** Vertical room a top bar widget leaves around itself, in pixels, on each side of the bar's height. */
const ITEM_MARGIN = 2;
/** The icon in place of a widget without data. */
const STAND_IN_SIZE = 16;

/** A top bar widget placed in the bar: its item, its layout id and the settings it was built with. */
export interface TopbarWidgetButton {
  readonly item: St.Widget;
  readonly layoutId: string;
  readonly key: string;
}

/** What makes a top bar widget be built again: the bar height, the monitor and its configuration. */
function keyOf(instance: WidgetInstance, height: number, { x, y, width, height: down }: Screen): string {
  return `${height}:${[x, y, width, down]}:${JSON.stringify(instance.config ?? {})}`;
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
    if (instance && button.key === keyOf(instance, height, bar.screen)) continue;
    removeTopbarWidget(bar, instanceId);
    changed = true;
  }
  for (const instance of wanted) {
    if (bar.widgetButtons.has(instance.id)) continue;
    const view = factory.create(instance, bar.screen as unknown as Record<string, unknown>,
      { screen: bar.screen, barHeight: itemHeight });
    // The widget's module may still be loading: the bar is synced again when the catalog changes.
    if (!view) continue;
    const layout = new BarFitLayout();
    layout.barHeight = itemHeight;
    const item = new St.Widget({ reactive: true, clip_to_allocation: true, layout_manager: layout });
    item.add_child(view.actor);
    const standIn = view.createStandIn(STAND_IN_SIZE);
    item.add_child(standIn);
    view.onPresence((presence) => {
      view.actor.visible = presence === 'widget';
      standIn.visible = presence === 'icon';
    });
    attachWidgetDetails(bar, item, instance);
    const layoutId = widgetLayoutId(instance.id);
    bar.items.set(layoutId, item);
    bar.widgetButtons.set(instance.id, { item, layoutId, key: keyOf(instance, height, bar.screen) });
    attachLayoutItem(bar, layoutId, item);
    changed = true;
  }
  if (changed) reloadLayout(bar);
}
