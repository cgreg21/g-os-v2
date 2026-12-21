// g-os imports this module as widget.js and calls create(context) for each widget instance.
// Widget vitesse réseau : débits de réception et d'émission, lus depuis /proc/net/dev.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import NetworkWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: NetworkWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // Not a drag handle: the callback only gives the component the root actor to watch its size.
  dragHandle: (actor, instance) => {
    instance.bindSize(actor);
    return actor;
  },
});
