"""Nautilus extension: change or reset the icon of a folder from its context menu.

The icon is picked from the current icon theme's "places" icons (folders and locations). It is stored in the
folder's own metadata (metadata::custom-icon), the attribute Nautilus's Properties > Icon also uses.
"""
import configparser
import glob
import os

import gi

gi.require_version('Gdk', '4.0')
gi.require_version('Gtk', '4.0')
gi.require_version('Nautilus', '4.1')
from gi.repository import Gdk, Gio, GLib, GObject, Gtk, Nautilus  # noqa: E402

ICON_ATTR = 'metadata::custom-icon'
FALLBACK_THEMES = ['hicolor', 'Adwaita']
# Size requested from the theme for the folder icon. Asking for a large size makes the theme pick its largest
# bitmap (or the SVG), so Nautilus does not scale up a small PNG and show it blurry.
ICON_PIXEL_SIZE = 256


def icon_search_dirs():
    dirs = [os.path.join(GLib.get_user_data_dir(), 'icons'), os.path.expanduser('~/.icons')]
    dirs += [os.path.join(data, 'icons') for data in GLib.get_system_data_dirs()]
    return [d for d in dirs if os.path.isdir(d)]


def find_theme_dir(name):
    for base in icon_search_dirs():
        path = os.path.join(base, name)
        if os.path.isfile(os.path.join(path, 'index.theme')):
            return path
    return None


def theme_chain(name, seen=None):
    """The theme, then the themes it inherits from, then the fallbacks. Each appears once."""
    seen = [] if seen is None else seen
    if name in seen:
        return seen
    seen.append(name)
    path = find_theme_dir(name)
    if path:
        parser = configparser.ConfigParser(interpolation=None, strict=False)
        parser.read(os.path.join(path, 'index.theme'), encoding='utf-8')
        for parent in parser.get('Icon Theme', 'Inherits', fallback='').split(','):
            if parent.strip():
                theme_chain(parent.strip(), seen)
    for fallback in FALLBACK_THEMES:
        theme_chain(fallback, seen)
    return seen


def place_icon_names(theme_name):
    """Names of the 'places' icons of a theme and of the themes it inherits from, sorted and without duplicates."""
    names = set()
    for theme in theme_chain(theme_name):
        path = find_theme_dir(theme)
        if not path:
            continue
        for file in glob.glob(os.path.join(path, '**', 'places', '*'), recursive=True):
            name, extension = os.path.splitext(os.path.basename(file))
            if os.path.isfile(file) and extension in ('.svg', '.png') and not name.endswith('-symbolic'):
                names.add(name)
    return sorted(names)


def current_theme_name():
    display = Gdk.Display.get_default()
    return Gtk.IconTheme.get_for_display(display).get_theme_name()


class IconPicker(Gtk.Window):
    """A window listing the 'places' icons of the current theme, with a search field."""

    def __init__(self, on_pick):
        super().__init__(title='Choisir une icône de dossier', default_width=640, default_height=600, modal=True)
        self.on_pick = on_pick
        self.by_child = {}

        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=8)
        for side in ('margin_top', 'margin_bottom', 'margin_start', 'margin_end'):
            setattr(box, side, 12)
        self.set_child(box)

        self.search = Gtk.SearchEntry(placeholder_text='Rechercher une icône')
        self.search.connect('search-changed', lambda *_: self.flow.invalidate_filter())
        box.append(self.search)

        self.flow = Gtk.FlowBox(selection_mode=Gtk.SelectionMode.SINGLE, max_children_per_line=3,
                                homogeneous=True, valign=Gtk.Align.START)
        self.flow.set_filter_func(self.matches)
        self.flow.connect('child-activated', self.on_child_activated)
        for name in place_icon_names(current_theme_name()):
            child = Gtk.FlowBoxChild()
            child.set_child(self.tile(name))
            self.by_child[child] = name
            self.flow.append(child)
        scroll = Gtk.ScrolledWindow(vexpand=True, child=self.flow)
        box.append(scroll)

        buttons = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=8, halign=Gtk.Align.END)
        cancel = Gtk.Button(label='Annuler')
        cancel.connect('clicked', lambda *_: self.close())
        self.choose = Gtk.Button(label='Choisir', css_classes=['suggested-action'], sensitive=False)
        self.choose.connect('clicked', self.on_choose_clicked)
        self.flow.connect('selected-children-changed', self.on_selection_changed)
        buttons.append(cancel)
        buttons.append(self.choose)
        box.append(buttons)

    def tile(self, name):
        tile = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=6, width_request=176)
        image = Gtk.Image.new_from_icon_name(name)
        image.set_pixel_size(128)
        label = Gtk.Label(label=name, ellipsize=3, max_width_chars=20)
        label.add_css_class('caption')
        tile.append(image)
        tile.append(label)
        return tile

    def matches(self, child):
        query = self.search.get_text().strip().lower()
        return query in self.by_child[child].lower()

    def on_child_activated(self, _flow, child):
        self.pick(self.by_child[child])

    def on_selection_changed(self, flow):
        self.choose.set_sensitive(bool(flow.get_selected_children()))

    def on_choose_clicked(self, _button):
        selected = self.flow.get_selected_children()
        if selected:
            self.pick(self.by_child[selected[0]])

    def pick(self, name):
        self.on_pick(name)
        self.close()


class FolderIconExtension(GObject.GObject, Nautilus.MenuProvider):
    def get_file_items(self, files):
        if not single_folder(files):
            return []
        change = Nautilus.MenuItem(name='FolderIcon::Change', label='Changer l’icône…')
        change.connect('activate', self.on_change, files[0])
        reset = Nautilus.MenuItem(name='FolderIcon::Reset', label='Réinitialiser l’icône')
        reset.connect('activate', self.on_reset, files[0])
        return [change, reset]

    def on_change(self, _item, folder):
        picker = IconPicker(lambda name: set_custom_icon(folder, name))
        picker.present()
        # Keep a reference so the window is not collected while it is open.
        self._picker = picker

    def on_reset(self, _item, folder):
        set_custom_icon(folder, None)


def single_folder(files):
    return len(files) == 1 and files[0].is_directory() and files[0].get_uri_scheme() == 'file'


def theme_icon_uri(icon_name):
    """The URI of the image file behind a theme icon name, or the name itself when no file is found."""
    theme = Gtk.IconTheme.get_for_display(Gdk.Display.get_default())
    paintable = theme.lookup_icon(icon_name, None, ICON_PIXEL_SIZE, 1, Gtk.TextDirection.NONE,
                                  Gtk.IconLookupFlags.NONE)
    file = paintable.get_file()
    return file.get_uri() if file else icon_name


def set_custom_icon(folder, icon_name):
    """Writes the icon name, or removes the attribute when icon_name is None. Returns True on success.

    Nautilus passes its own file objects (not Gio.File), so the folder is reopened by URI as a Gio.File.
    """
    uri = folder.get_uri()
    location = Gio.File.new_for_uri(uri)
    if icon_name is None:
        ok = location.set_attribute(ICON_ATTR, Gio.FileAttributeType.INVALID, None, Gio.FileQueryInfoFlags.NONE, None)
    else:
        # Nautilus shows the icon from its file URI, not from a theme name.
        ok = location.set_attribute_string(ICON_ATTR, theme_icon_uri(icon_name), Gio.FileQueryInfoFlags.NONE, None)
    if ok:
        # Ask Nautilus to redraw the folder with its new icon.
        Nautilus.FileInfo.create_for_uri(uri).invalidate_extension_info()
    return ok
