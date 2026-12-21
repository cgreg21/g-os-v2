// g-os imports this module as widget.js and calls create(context) for each widget instance.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import SystemDashboardWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: SystemDashboardWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
});
