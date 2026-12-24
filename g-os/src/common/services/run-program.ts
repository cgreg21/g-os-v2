import Gio from 'gi://Gio';
import type GLib from 'gi://GLib';
import { gioCall } from 'gnome-extension-framework/runtime';

/** Runs a program with this input, and returns what it wrote. */
export async function runProgram(command: readonly string[], cancellable: Gio.Cancellable | null = null, input: GLib.Bytes | null = null): Promise<string> {
  const flags = Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE | (input ? Gio.SubprocessFlags.STDIN_PIPE : 0);
  const process = Gio.Subprocess.new([...command], flags);
  const id = cancellable?.connect(() => process.force_exit());
  try {
    const [, output, errors] = await gioCall<[boolean, GLib.Bytes | null, GLib.Bytes | null]>(
      (done) => process.communicate_async(input, null, done), (_source, result) => process.communicate_finish(result) as any);
    const text = (bytes: GLib.Bytes | null) => new TextDecoder().decode(bytes?.toArray() ?? new Uint8Array());
    if (!process.get_successful() && !cancellable?.is_cancelled()) throw new Error(text(errors).trim() || `${command[0]} a échoué`);
    return text(output);
  } finally {
    if (id) cancellable!.disconnect(id);
  }
}
