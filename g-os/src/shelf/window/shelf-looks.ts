import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import { signal, type Signal } from 'gnome-extension-framework/runtime';
import { call } from '../../common/services/gio-call.ts';
import { readPicture } from '../../common/services/read-picture.ts';
import type { ItemLook } from '../components/shelf-panel.ts';
import type { ShelfItem } from '../models/shelf-list.ts';

const SIZE = 80;
const FILE = new Gio.ThemedIcon({ name: 'text-x-generic' });
const TEXT = new Gio.ThemedIcon({ name: 'insert-text-symbolic' });
const ATTRIBUTES = 'standard::icon,standard::content-type';

/** The icon of a file, then the picture in it if there is one. */
async function* read(uri: string): AsyncGenerator<ItemLook> {
  const file = Gio.File.new_for_uri(uri);
  const info = await call<Gio.FileInfo>((done) => file.query_info_async(ATTRIBUTES, 0, 0, null, done), (source, result) => source.query_info_finish(result));
  const icon = info.get_icon() ?? FILE;
  yield { icon, preview: null };
  if (info.get_content_type()?.startsWith('image/')) {
    yield { icon, preview: Gdk.Texture.new_for_pixbuf(await readPicture(file, SIZE, SIZE, new Gio.Cancellable())) };
  }
}

async function follow(uri: string, look: Signal<ItemLook>): Promise<void> {
  const looks = read(uri);
  while (true) {
    // What cannot be read keeps the icon it has.
    const next = await looks.next().catch(() => null);
    if (!next || next.done) return;
    look.set(next.value);
  }
}

/** The icon of each line, and a small copy of the pictures, read once in the background. */
export function createLooks(): (item: ShelfItem) => ItemLook {
  const looks = new Map<number, Signal<ItemLook>>();
  return ({ id, uri }) => {
    let look = looks.get(id);
    if (!look) {
      looks.set(id, look = signal<ItemLook>({ icon: uri ? FILE : TEXT, preview: null }));
      if (uri) void follow(uri, look);
    }
    return look.get();
  };
}
