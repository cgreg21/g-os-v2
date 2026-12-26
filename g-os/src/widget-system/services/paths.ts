import GLib from 'gi://GLib';
import type { CollectionRoots } from '../models/collections.ts';
import { joinPath } from '../models/file-system.ts';

/** Folder of the widgets installed by the user. The Shell and the preferences use the same store. */
export function userWidgetRoot(): string {
  return joinPath(GLib.get_user_data_dir(), 'g-os-2', 'widgets');
}

/** Folder of the widgets bundled with g-os, inside the extension. */
export function bundledWidgetRoot(extensionPath: string): string {
  return joinPath(extensionPath, 'widgets');
}

/** What the user adds to the options of the widgets, as the faces of a clock. */
export const collectionRoots = (): CollectionRoots =>
  ({ data: joinPath(GLib.get_user_data_dir(), 'g-os-2'), cache: joinPath(GLib.get_user_cache_dir(), 'g-os-2') });
