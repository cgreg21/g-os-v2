// g-os imports this module as widget.js and calls create(context) for each widget instance.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import CalendarWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: CalendarWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // The 1x1 and detail Dock formats keep the built-in calendar view.
  dock: (raw) => raw.api.createDockBuiltin('calendar', raw),
  // The month view is dragged by its heading; the compact view by its whole card.
  dragHandle: (root, instance) => instance.dragHandle() ?? root,
});
