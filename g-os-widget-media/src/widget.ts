// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import {defineGosWidget, type StClutterNamespace, type StNamespace} from 'gnome-extension-framework/runtime';
import {createStUiRegistry} from 'gnome-extension-framework/ui';
import {MediaWidgetComponent} from './app/media-widget.ts';

export const create = defineGosWidget({
  component: MediaWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // GEF calls this once the root actor exists. The whole card is the handle: its menu opens and the wheel turns its stack anywhere.
  dragHandle: (root, instance) => {
    (instance as MediaWidgetComponent).attach(root);
    return root;
  },
});
