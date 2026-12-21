// g-os imports this module as widget.js and calls create(context) for each widget instance.
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { defineGosWidget, type StClutterNamespace, type StNamespace } from 'gnome-extension-framework/runtime';
import { createStUiRegistry } from 'gnome-extension-framework/ui';
import NotesWidgetComponent from './app/widget.component.ts';

export const create = defineGosWidget({
  component: NotesWidgetComponent,
  St: St as StNamespace,
  clutter: Clutter as StClutterNamespace,
  components: createStUiRegistry,
  // On the desktop the card header is the drag handle; elsewhere the root is used.
  dragHandle: (root, instance) => instance.dragHandle() ?? root,
});
