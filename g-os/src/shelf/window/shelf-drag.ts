import Gdk from 'gi://Gdk?version=4.0';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';
import type { Dragged } from '../components/shelf-panel.ts';

/** Whether something of the shelf is being dragged: it is not put back on the shelf. */
export let isDraggingOut = false;

/** A line that can be dragged to another application; `taken` tells it was received there. */
export const ShelfDrag = GObject.registerClass({
  GTypeName: 'GosShelfDrag',
  Signals: { taken: {} },
  Properties: { content: (GObject.ParamSpec as any).jsobject('content', '', '', GObject.ParamFlags.READWRITE) },
}, class ShelfDrag extends Gtk.Box {
  /** Gives what is dragged, asked for when the drag starts. An object: GJS takes no function as a property. */
  content!: Dragged;

  constructor({ content, ...props }: any = {}) {
    super(props);
    this.content = content;
    this.set_cursor_from_name('grab');
    // An application that moves a file does it itself: nothing is deleted here.
    const source = new Gtk.DragSource({ actions: Gdk.DragAction.COPY | Gdk.DragAction.MOVE });
    let cancelled = false;
    source.connect('prepare', () => this.content.give());
    source.connect('drag-begin', () => {
      cancelled = false;
      isDraggingOut = true;
      source.set_icon(new Gtk.WidgetPaintable({ widget: this }).get_current_image(), 20, 20);
    });
    source.connect('drag-cancel', () => {
      cancelled = true;
      return false;
    });
    source.connect('drag-end', () => {
      isDraggingOut = false;
      if (!cancelled) (this as any).emit('taken');
    });
    this.add_controller(source);
  }
});
