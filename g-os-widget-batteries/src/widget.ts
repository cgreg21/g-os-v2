// g-os imports this module as widget.js and calls create(context) for each widget instance.
// Batteries : niveau de l'ordinateur et des appareils Bluetooth, en anneaux ou en liste, lus depuis UPower.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import BatteriesWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: BatteriesWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // Not a drag handle: the callback only gives the component the root actor to watch its size.
  dragHandle: (actor, instance) => {
    instance.bindSize(actor);
    return actor;
  },
});
