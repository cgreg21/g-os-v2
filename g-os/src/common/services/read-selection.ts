import Gio from 'gi://Gio';
import type GLib from 'gi://GLib';
import type Meta from 'gi://Meta';
import { gioCall } from 'gnome-extension-framework/runtime';

/** Reads what an application copied or drags, as one type: null when it is gone, empty or larger than `limit`. */
export async function readSelection(kind: Meta.SelectionType, type: string, limit: number, cancellable: Gio.Cancellable): Promise<GLib.Bytes | null> {
  const selection = global.display.get_selection();
  const output = Gio.MemoryOutputStream.new_resizable();
  try {
    // One byte more than the limit tells a content that is too large from one that just fits.
    await gioCall((done) => selection.transfer_async(kind, type, limit + 1, output, cancellable, done),
      (source, result) => source.transfer_finish(result));
    output.close(null);
  } catch {
    return null;
  }
  const bytes = output.steal_as_bytes();
  const size = bytes.get_size();
  return cancellable.is_cancelled() || size === 0 || size > limit ? null : bytes;
}
