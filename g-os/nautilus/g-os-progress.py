"""Tells the Dock of g-os how far the copies of Files are.

nautilus-python loads this file when Files starts; g-os links it into ~/.local/share/nautilus-python/extensions.
Files offers nothing for this to its extensions: its own objects are read here, by the names it gives them. If a later
version renames them, the Dock shows no progress and Files works as usual.
"""

import sys

from gi.repository import Gio, GLib, GObject

FILES = 'application://org.gnome.Nautilus.desktop'
# What the Dock listens to, as many applications send it (the "launcher API" of Unity).
LAUNCHER = 'com.canonical.Unity.LauncherEntry'
# A copy that ends at once shows nothing, in milliseconds.
PATIENCE = 500
STEP = 0.01


class Progress:
    """The operations of Files under way, as one progress: their average."""

    def __init__(self):
        self.running = set()
        self.shown = None
        self.bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
        # Files has only one, whoever asks for it.
        self.manager = GObject.new(GObject.type_from_name('NautilusProgressInfoManager'))
        self.manager.connect('new-progress-info', self.follow)

    def follow(self, _manager, operation):
        waiting = GLib.timeout_add(PATIENCE, self.begin, operation)
        operation.connect('finished', self.end, waiting)

    def begin(self, operation):
        self.running.add(operation)
        operation.connect('progress-changed', lambda _operation: self.tell())
        self.tell()
        return GLib.SOURCE_REMOVE

    def end(self, operation, waiting):
        if operation in self.running:
            self.running.remove(operation)
            self.tell()
        else:
            GLib.source_remove(waiting)

    def tell(self):
        # Negative while Files is still counting.
        parts = [max(0, one.get_property('progress')) for one in self.running]
        progress = sum(parts) / len(parts) if parts else None
        if None not in (progress, self.shown) and abs(progress - self.shown) < STEP:
            return
        self.shown = progress
        properties = {'progress-visible': GLib.Variant('b', bool(parts)), 'progress': GLib.Variant('d', progress or 0)}
        self.bus.emit_signal(None, '/org/gnome/Nautilus/GosProgress', LAUNCHER, 'Update',
                             GLib.Variant('(sa{sv})', (FILES, properties)))


def start():
    global progress
    try:
        progress = Progress()
    except (GLib.Error, RuntimeError, TypeError) as error:
        print(f'g-os: no progress of the copies in the Dock: {error}', file=sys.stderr)
    return GLib.SOURCE_REMOVE


# Once Files is ready, but before anything else: the copy may be what it was started for.
GLib.idle_add(start, priority=GLib.PRIORITY_HIGH)
