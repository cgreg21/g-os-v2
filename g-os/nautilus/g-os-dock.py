"""« Ajouter au Dock » in the menu of the folders of Files: they join the Dock of g-os.

nautilus-python loads this file when Files starts; g-os links it into ~/.local/share/nautilus-python/extensions.
"""

import os

from gi.repository import Gio, GObject, Nautilus

FOLDERS = 'dock-folders'


def g_os_settings():
    # The link leads back to the folder of the extension, which has its own settings schema.
    extension = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
    source = Gio.SettingsSchemaSource.new_from_directory(
        os.path.join(extension, 'schemas'), Gio.SettingsSchemaSource.get_default(), False)
    return Gio.Settings.new_full(source.lookup('org.gnome.shell.extensions.g-os-2', False), None, None)


class GosDockMenu(GObject.GObject, Nautilus.MenuProvider):
    def __init__(self):
        super().__init__()
        self.settings = g_os_settings()

    def get_file_items(self, files):
        """Only for folders: a single file among them, and there is no entry."""
        if not files or not all(file.is_directory() for file in files):
            return []
        return self.entry('Selection', [file.get_uri() for file in files])

    def get_background_items(self, folder):
        """The open folder, unless it is a list that Files makes up (search, recent files, starred files)."""
        return self.entry('Open', [folder.get_uri()]) if folder.get_uri_scheme() == 'file' else []

    def entry(self, name, uris):
        # Files prepares the entries of both menus together, and tells them apart by their name only.
        if not self.settings.get_boolean('show-dock') or not self.settings.is_writable(FOLDERS):
            return []
        present = self.settings.get_strv(FOLDERS)
        missing = [uri for uri in uris if uri not in present]
        label = 'Ajouter au Dock' if missing else 'Retirer du Dock'
        item = Nautilus.MenuItem(name=f'GosDockMenu::{name}', label=label)
        item.connect('activate', self.add if missing else self.remove, missing or uris)
        return [item]

    def add(self, _item, uris):
        # Files keeps an entry as long as the selection stays: the Dock may have the folder since then.
        present = self.settings.get_strv(FOLDERS)
        self.settings.set_strv(FOLDERS, present + [uri for uri in uris if uri not in present])

    def remove(self, _item, uris):
        self.settings.set_strv(FOLDERS, [uri for uri in self.settings.get_strv(FOLDERS) if uri not in uris])
