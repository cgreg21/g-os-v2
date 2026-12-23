import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import { call } from '../../common/services/gio-call.ts';
import { cleanText, enlargement, installedLanguages } from '../models/screen-text.ts';

interface Area { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

/** Tesseract, which reads the text of a picture on this computer; null when it is not installed. */
export const textReader = (): string | null => GLib.find_program_in_path('tesseract');

/** Runs Tesseract with this input, and returns what it wrote. */
async function run(options: readonly string[], input: GLib.Bytes | null, cancellable: Gio.Cancellable): Promise<string> {
  const flags = Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE | (input ? Gio.SubprocessFlags.STDIN_PIPE : 0);
  const process = Gio.Subprocess.new([textReader()!, ...options], flags);
  const id = cancellable.connect(() => process.force_exit());
  try {
    const [, output, errors] = await call<[boolean, GLib.Bytes | null, GLib.Bytes | null]>(
      (done) => process.communicate_async(input, null, done), (_source, result) => process.communicate_finish(result) as any);
    const text = (bytes: GLib.Bytes | null) => new TextDecoder().decode(bytes?.toArray() ?? new Uint8Array());
    if (!process.get_successful() && !cancellable.is_cancelled()) throw new Error(text(errors).trim() || 'Tesseract a échoué');
    return text(output);
  } finally {
    cancellable.disconnect(id);
  }
}

/** The text in an area of the screen, in any of the languages installed for Tesseract. */
export async function readScreenText({ x, y, width, height }: Area, cancellable: Gio.Cancellable): Promise<string> {
  const stream = Gio.MemoryOutputStream.new_resizable();
  const shot = new Shell.Screenshot();
  await call((done) => shot.screenshot_area(x, y, width, height, stream, done), (_source, result) => shot.screenshot_area_finish(result));
  stream.close(null);
  const picture = GdkPixbuf.Pixbuf.new_from_stream(Gio.MemoryInputStream.new_from_bytes(stream.steal_as_bytes()), null)!;
  const scale = enlargement(picture.width, picture.height);
  const large = picture.scale_simple(Math.round(picture.width * scale), Math.round(picture.height * scale), GdkPixbuf.InterpType.BILINEAR)!;
  // Quick to write: it is only read once.
  const [, png] = large.save_to_bufferv('png', ['compression'], ['1']);
  const languages = installedLanguages(await run(['--list-langs'], null, cancellable));
  if (languages.length === 0) throw new Error('Tesseract n’a aucune langue installée');
  return cleanText(await run(['stdin', 'stdout', '-l', languages.join('+'), '--psm', '6'], new GLib.Bytes(png), cancellable));
}
