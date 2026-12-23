import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { call } from '../../common/services/gio-call.ts';

/** The capacity of the disk that holds a file, in bytes. Rejects once cancelled, or when the disk does not answer. */
export async function diskCapacity(file: Gio.File, cancellable: Gio.Cancellable): Promise<{ free: number; total: number }> {
  const info = await call<Gio.FileInfo>((done) => file.query_filesystem_info_async('filesystem::size,filesystem::free',
    GLib.PRIORITY_DEFAULT, cancellable, done), (source, result) => source.query_filesystem_info_finish(result));
  return { free: info.get_attribute_uint64('filesystem::free'), total: info.get_attribute_uint64('filesystem::size') };
}
