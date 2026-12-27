// SPDX-License-Identifier: GPL-3.0-only
// g-os imports this module as widget.js and calls create(context) for each widget instance.
// Port de KDE Modern reClock (YoannDev90), issu de KDE Modern Clock (Prayag Jain), modifié depuis décembre 2026 :
// rendu jour / date / heure / fuseau secondaire.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import ReclockWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: ReclockWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // Not a drag handle: the callback only gives the component the root actor to watch its size.
  dragHandle: (actor, instance) => {
    instance.bindSize(actor);
    return actor;
  },
});
