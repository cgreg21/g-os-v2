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
  dragHandle: (_root, instance) => (instance as MediaWidgetComponent).info ?? undefined,
});
