import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { call } from '../../common/services/gio-call.ts';
import { createThumbnail } from './clipboard-thumbnail.ts';
import { pngSize, readableType, type CopiedImage } from '../models/clipboard-history.ts';

const CLIPBOARD = Meta.SelectionType.SELECTION_CLIPBOARD;
/** A larger copy is not kept. */
const MAX_TEXT = 1024 * 1024;
const MAX_IMAGE = 20 * 1024 * 1024;

export type Copy = { text: string } | { image: CopiedImage };

/** Reads each new content of the clipboard, unless it is secret, too large or of another kind than text and images. */
export class ClipboardReader {
  private readonly scope = new ResourceScope();
  private reading: Gio.Cancellable | null = null;

  constructor(private readonly copied: (copy: Copy) => void) {
    const selection = global.display.get_selection();
    this.scope.connect(selection, 'owner-changed', (_selection: unknown, type: unknown, source: unknown) => {
      if (type !== CLIPBOARD) return;
      this.reading?.cancel();
      if (source) void this.read(selection);
    });
    this.scope.add(() => this.reading?.cancel());
  }

  dispose(): void {
    this.scope.dispose();
  }

  private async read(selection: Meta.Selection): Promise<void> {
    const type = readableType(selection.get_mimetypes(CLIPBOARD));
    if (!type) return;
    const cancellable = this.reading = new Gio.Cancellable();
    const limit = type === 'image/png' ? MAX_IMAGE : MAX_TEXT;
    const output = Gio.MemoryOutputStream.new_resizable();
    try {
      // One byte more than the limit tells a copy that is too large from one that just fits.
      await call((done) => selection.transfer_async(CLIPBOARD, type, limit + 1, output, cancellable, done),
        (source, result) => source.transfer_finish(result));
      output.close(null);
    } catch {
      return; // The application is gone, or a newer copy replaced this one.
    }
    const bytes = output.steal_as_bytes();
    const size = bytes.get_size();
    if (cancellable.is_cancelled() || size === 0 || size > limit) return;
    if (type !== 'image/png') {
      this.copied({ text: new TextDecoder().decode(bytes.toArray()) });
      return;
    }
    const picture = pngSize(bytes.toArray());
    if (!picture) return;
    try {
      const thumbnail = await createThumbnail(bytes, picture, cancellable);
      if (!cancellable.is_cancelled()) this.copied({ image: { bytes, ...picture, thumbnail } });
    } catch {
      // Not a picture that can be read, or a newer copy replaced it.
    }
  }
}
