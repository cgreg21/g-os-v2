// g-os importe ce module sous le nom widget.js et appelle create(context) pour chaque instance.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import {defineGosWidget, type StClutterNamespace, type StNamespace} from 'gnome-extension-framework/runtime';
import {createStUiRegistry} from 'gnome-extension-framework/ui';
import {AOT_RENDER} from './app/aot-render.ts';
import {MediaWidgetComponent} from './app/media-widget.ts';
import {ScrollingLabel} from './app/scrolling-label.ts';

export const create = defineGosWidget({
  component: MediaWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: () => {
    const registry = createStUiRegistry();
    registry.registerType(ScrollingLabel, AOT_RENDER);
    return registry;
  },
  dragHandle: (_root, instance) => (instance as MediaWidgetComponent).info ?? undefined,
});
