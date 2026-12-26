import type { Screen } from '../../core/services/screens-service.ts';
import { addedRevision } from '../models/collections.ts';
import { placedOn } from '../models/equivalent-place.ts';
import { widgetGridPlacement, widgetMinimumSize, type Area, type WidgetInstance } from '../models/instances.ts';
import type { WidgetCatalogService } from './catalog-service.ts';

/** A widget to show on the desktop, as it is on the present work area of its screen. */
export interface PlannedWidget {
  readonly instance: WidgetInstance;
  readonly screen: Screen;
  /** What the view is built from: another one builds it again. */
  readonly shape: string;
  readonly placement: Area;
  /** The place, and the point it is measured from: another one only moves the view, or its editor. */
  readonly position: string;
}

/** The fields that only say where a widget is: changing them moves it, it does not rebuild it. */
const PLACEMENT_FIELDS = ['column', 'row', 'offsetX', 'offsetY', 'areaWidth', 'areaHeight', 'anchor', 'stack'] as const;
/** Put first as well, so that a field that was missing does not change the order, and with it the text to compare. */
const NO_PLACE = Object.fromEntries(PLACEMENT_FIELDS.map((field) => [field, 0]));

/** The widgets of the desktops of the connected screens. */
export function desktopPlan(stored: readonly WidgetInstance[], screens: readonly Screen[], catalog: WidgetCatalogService, grid: number): Map<string, PlannedWidget> {
  const plan = new Map<string, PlannedWidget>();
  for (const screen of screens) {
    const here = stored.filter((one) => one.enabled && one.target === 'desktop' && one.monitor === screen.id)
      .map((one) => widgetMinimumSize(one, catalog.entry(one.widget)?.manifest.minimum, grid));
    const placed = placedOn(here, screen.workArea, grid);
    for (const { id } of here) {
      const instance = placed.get(id)!;
      const entry = catalog.entry(instance.widget);
      const shape = JSON.stringify([{ ...NO_PLACE, ...instance, ...NO_PLACE }, screen.id, instance.foreground, entry?.manifest.version, entry?.directory,
        addedRevision(entry, instance.config), catalog.creator(instance.widget) !== undefined]);
      const placement = widgetGridPlacement(instance, screen.workArea, grid);
      plan.set(id, { instance, screen, shape, placement, position: JSON.stringify([placement, instance.anchor, instance.offsetX, instance.offsetY]) });
    }
  }
  return plan;
}

/** The widgets with the size of the area they are on, for those that do not say it yet; null when all of them do. */
export function withAreas(stored: readonly WidgetInstance[], screens: readonly Screen[]): WidgetInstance[] | null {
  let changed = false;
  const all = stored.map((one) => {
    const area = one.target === 'desktop' && !one.areaWidth && screens.find(({ id }) => id === one.monitor)?.workArea;
    if (!area) return one;
    changed = true;
    return { ...one, areaWidth: area.width, areaHeight: area.height };
  });
  return changed ? all : null;
}
