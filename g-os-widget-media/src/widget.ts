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
  // GEF calls this once the root actor exists: the widget takes the root here, and its information box is the drag handle.
  dragHandle: (root, instance) => {
    const widget = instance as MediaWidgetComponent;
    widget.attach(root);
    return widget.info ?? undefined;
  },
});
