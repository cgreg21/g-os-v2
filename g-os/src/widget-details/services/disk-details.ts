import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { every } from '../../common/services/every.ts';
import { diskRows, type DiskFacts } from '../models/detail-rows.ts';
import type { DetailSource } from './detail-sources.ts';
import { diskCapacity } from './disk-capacity.ts';

const DISK_SECONDS = 10;

type Place = Omit<DiskFacts, 'free' | 'total'> & { readonly file: Gio.File };

/** The disk of the system, then what is plugged in and the shares. */
function places(monitor: Gio.VolumeMonitor): Place[] {
  return [
    { key: 'home', icon: 'drive-harddisk-symbolic', name: 'Ordinateur', file: Gio.File.new_for_path(GLib.get_home_dir()) },
    ...monitor.get_mounts().filter((mount) => !mount.is_shadowed()).map((mount) => {
      const file = mount.get_root();
      return { key: file.get_uri(), icon: file.get_uri_scheme() === 'file' ? 'media-removable-symbolic' : 'folder-remote-symbolic',
        name: mount.get_name(), file };
    }),
  ];
}

export const diskDetails: DetailSource = (show, scope) => {
  const monitor = Gio.VolumeMonitor.get();
  const cancellable = new Gio.Cancellable();
  scope.add(() => cancellable.cancel());
  const known = new Map<string, DiskFacts>();
  const refresh = () => {
    const present = places(monitor);
    // Each disk as soon as it answers: a share may take long.
    const draw = () => show(diskRows(present.flatMap(({ key }) => known.get(key) ?? [])));
    for (const { file, ...place } of present) {
      diskCapacity(file, cancellable).then((capacity) => {
        known.set(place.key, { ...place, ...capacity });
        draw();
      }).catch(() => { /* Closed, or a disk that does not tell: its line is left out. */ });
    }
    if (known.size > 0) draw();
  };
  for (const name of ['mount-added', 'mount-removed']) scope.connect(monitor, name, refresh);
  every(DISK_SECONDS, refresh, scope);
  refresh();
};
