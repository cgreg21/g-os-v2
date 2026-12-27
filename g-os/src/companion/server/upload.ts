import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Soup from 'gi://Soup?version=3.0';
import { freeName, safeName } from '../models/server-names.ts';

/** Writes the body of a request in the downloads folder as it comes. An interrupted file is not kept. */
export function receiveFile(message: Soup.ServerMessage, folder: string, wanted: string, received: (path: string) => void): void {
  const body = message.get_request_body();
  body.set_accumulate(false);
  GLib.mkdir_with_parents(folder, 0o755);
  const exists = (name: string): boolean => GLib.file_test(`${folder}/${name}`, GLib.FileTest.EXISTS);
  const part = Gio.File.new_for_path(`${folder}/.g-os-${GLib.uuid_string_random()}.part`);
  let output: Gio.FileOutputStream | null = part.create(Gio.FileCreateFlags.PRIVATE, null);
  const drop = (): void => {
    if (!output) return;
    try {
      output.close(null);
    } catch { /* The disk is full. */ }
    output = null;
    part.delete(null);
  };
  const fail = (error: unknown): void => {
    printerr('g-os companion:', error);
    drop();
    message.set_status(507, null);
  };
  message.connect('got-chunk', (_message, chunk) => {
    if (!output) return;
    try {
      output.write_all((chunk as GLib.Bytes).toArray(), null);
    } catch (error) {
      fail(error);
    }
  });
  message.connect('got-body', () => {
    if (!output) return;
    try {
      output.close(null);
      const target = Gio.File.new_for_path(`${folder}/${freeName(safeName(wanted), exists)}`);
      part.move(target, Gio.FileCopyFlags.NONE, null, null);
      output = null;
      message.set_status(204, null);
      received(target.get_path()!);
    } catch (error) {
      fail(error);
    }
  });
  message.connect('finished', drop);
  message.connect('disconnected', drop);
}
