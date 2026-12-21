import type { WidgetTarget } from '../models/targets.ts';
import type St from 'gi://St';
import type { ViewScope } from '../models/view-scope.ts';
import { createWidgetButton, createWidgetCard } from '../components/widget-parts.ts';
import { apiBox, apiEntry, apiIcon, apiLabel } from '../components/api-elements.ts';
import { createScrollBox } from 'gnome-extension-framework/ui';

export interface ElementOptions {
  readonly scope: ViewScope;
  readonly widget: string;
  readonly target: WidgetTarget;
  /** Adds a tooltip to a button (Dock style). */
  readonly tooltip: (actor: St.Widget, title: string | (() => string)) => void;
}

/** Building blocks of the widget api, all GTPL components: boxes, lists, labels, icons, buttons, entries and cards. */
export function createElements({ scope, widget, target, tooltip }: ElementOptions) {
  return {
    box: apiBox,
    list: () => {
      const content = apiBox({ vertical: true, style_class: 'g-os-utility-body' });
      const actor = createScrollBox(content, { clip: true, expand: true });
      return { actor, content };
    },
    label: apiLabel,
    icon: apiIcon,
    button: (name: string, title: string | (() => string), callback: () => void) => {
      const button = createWidgetButton({ iconName: name, name: typeof title === 'function' ? title() : title, onClick: scope.guard(callback) });
      tooltip(button, title);
      return button;
    },
    entry: apiEntry,
    card: (title: string, iconName = 'applications-utilities') => createWidgetCard({ widget, target, title, iconName }),
  };
}
