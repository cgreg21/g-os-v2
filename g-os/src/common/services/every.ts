import GLib from 'gi://GLib';

/** Calls back again and again, until the scope is disposed. */
export function every(seconds: number, callback: () => void, scope: { add(cleanup: () => void): void }): void {
  const id = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, seconds, () => {
    callback();
    return GLib.SOURCE_CONTINUE;
  });
  scope.add(() => GLib.source_remove(id));
}
