/**
 * The window of the shelf: `gjs -m shelf-window.js <width> <height>`. The Shell cannot exchange a drag with the
 * applications, so g-os starts this small GTK program, and shows and hides it (shelf/services/shelf-service.ts). Each line
 * it writes is a message in JSON: how many things it holds, or that it asks to be hidden.
 */
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';
import Adw from 'gi://Adw?version=1';
import { createGtkRenderHost, effect, Injector, mountDecoratedComponent } from 'gnome-extension-framework/runtime';
import { ShelfPanel } from './shelf/components/shelf-panel.ts';
import { ShelfList, type ShelfItem } from './shelf/models/shelf-list.ts';
import { ShelfDrag } from './shelf/window/shelf-drag.ts';
import { acceptDrops, clearPictures } from './shelf/window/shelf-drop.ts';
import { createLooks } from './shelf/window/shelf-looks.ts';

const CSS = `
window.shelf { border-radius: 14px; background-color: alpha(@window_bg_color, 0.78); backdrop-filter: blur(12px); box-shadow: 0 4px 22px 2px rgba(0, 0, 0, 0.42); }
.shelf-header { padding: 8px 8px 4px 16px; min-height: 34px; }
.shelf-items { padding: 4px 8px 8px 8px; }
.shelf-item { padding: 6px 6px 6px 8px; border-radius: 10px; background-color: alpha(currentColor, 0.06); }
.shelf-item:hover { background-color: alpha(currentColor, 0.12); }
.shelf-target { box-shadow: inset 0 0 0 2px @accent_bg_color; border-radius: 14px; }`;

const [width, height] = ARGV.map(Number);
const list = new ShelfList();

function contentOf(items: readonly ShelfItem[]): Gdk.ContentProvider {
  const files = items.filter(({ uri }) => uri);
  if (files.length > 0) return Gdk.ContentProvider.new_for_value(Gdk.FileList.new_from_list(files.map(({ uri }) => Gio.File.new_for_uri(uri))) as any);
  const text = new GObject.Value();
  text.init(GObject.TYPE_STRING);
  text.set_string(items[0]!.text);
  return Gdk.ContentProvider.new_for_value(text);
}

// Without an application id, the Shell names the window after the program.
GLib.set_prgname('Étagère');
const app = new Adw.Application({ flags: Gio.ApplicationFlags.NON_UNIQUE });
app.connect('activate', () => {
  clearPictures();
  const provider = new Gtk.CssProvider();
  provider.load_from_string(CSS);
  Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default()!, provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

  const window = new Gtk.ApplicationWindow({ application: app, title: 'Étagère', default_width: width || 280, default_height: height || 440,
    resizable: false, overflow: Gtk.Overflow.HIDDEN });
  window.add_css_class('shelf');
  // GTK only draws a shadow around a window that has its own title bar: this one is empty.
  window.set_titlebar(new Gtk.Box({ visible: false }));
  const host = createGtkRenderHost(Gtk as any, { adw: Adw as any, components: { ShelfDrag } as any });
  const panel = mountDecoratedComponent(ShelfPanel, new Injector([]), host as any, { list, look: createLooks(), content: contentOf }, {}) as any;
  panel.instance.taken.subscribe((items: readonly ShelfItem[]) => list.remove(items.map(({ id }) => id)));
  panel.view.node.set_size_request(width || 280, height || 440);
  window.set_child(panel.view.node);
  acceptDrops(panel.view.node, list);

  const keys = new Gtk.ShortcutController({ propagation_phase: Gtk.PropagationPhase.CAPTURE });
  keys.add_shortcut(new Gtk.Shortcut({ trigger: Gtk.ShortcutTrigger.parse_string('Escape'), action: Gtk.CallbackAction.new(() => {
    print(JSON.stringify({ hide: true }));
    return true;
  }) }));
  window.add_controller(keys);
  effect(() => print(JSON.stringify({ count: list.items.get().length })));
  window.present();
});
app.run([]);
