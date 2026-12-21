// g-os imports this module as widget.js and calls create(context) for each widget instance.
// Horloge analogique : cadran, graduations et aiguilles dessinés avec Cairo.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import AnalogClockWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: AnalogClockWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // Not a drag handle: the callback only gives the component the root actor, to size the face with the widget.
  dragHandle: (actor, instance) => {
    instance.bindSize(actor);
    return actor;
  },
});
