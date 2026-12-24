import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { call } from '../../common/services/gio-call.ts';
import { conceal } from '../../common/services/motion.ts';
import { readSelection } from '../../common/services/read-selection.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { createDockDropMark } from '../components/dock-drop-mark.ts';
import { insertionAt, orderWith, readUriList } from '../models/dock-drop.ts';
import { isOutsideDock } from './dock-removal.ts';

const DRAG = Meta.SelectionType.SELECTION_DND;
const FILES = 'text/uri-list';
const MAX_LIST = 256 * 1024;
/** How often the pointer is looked at while files are dragged, in ms: the Shell is told nothing of the drag itself. */
const TICK = 50;
const BUTTONS = Clutter.ModifierType.BUTTON1_MASK | Clutter.ModifierType.BUTTON2_MASK | Clutter.ModifierType.BUTTON3_MASK;
const THICKNESS = 4;

interface Folders {
  uris: string[];
  label: string;
}

/**
 * Folders dragged from Files, or from another application, join the Dock where they are dropped. Anything else is
 * ignored: the drag is only read once it is over a Dock, and nothing shows if it holds a single file.
 */
export class DockFolderDrop {
  private readonly scope = new ResourceScope();
  /** Of the drag under way, when it holds files. */
  private drag: Gio.Cancellable | null = null;
  /** Null until they are known, and for a drag that the Dock does not take. */
  private folders: Folders | null = null;
  private read = false;
  private mark: St.Widget | null = null;
  /** The Dock under the pointer, and the place in it. */
  private place: { screen: any; index: number } | null = null;

  constructor(private readonly host: any, private readonly settings: SettingsService) {
    const selection = global.display.get_selection();
    // An application that starts a drag owns this selection until it ends.
    this.scope.connect(selection, 'owner-changed', (_selection: unknown, type: unknown, owner: unknown) => {
      if (type !== DRAG) return;
      if (!owner) this.finish();
      this.end();
      if (owner && selection.get_mimetypes(DRAG).includes(FILES)) this.begin();
    });
    this.scope.add(() => this.end());
  }

  dispose(): void {
    this.scope.dispose();
  }

  private begin(): void {
    if (!this.settings.bool('show-dock') || !this.settings.settings.is_writable('dock-folders')) return;
    this.drag = new Gio.Cancellable();
    this.read = false;
    this.look();
  }

  private end(): void {
    this.drag?.cancel();
    this.drag = null;
    this.folders = null;
    this.host._tasks.cancel('folder-drop');
    this.leave();
  }

  /** Escape ends a drag too, but with the button still down. */
  private finish(): void {
    if (this.folders) this.point();
    if (this.folders && this.place && !(global.get_pointer()[2] & BUTTONS)) this.drop(this.folders, this.place);
  }

  private look(): void {
    this.point();
    this.host._tasks.timeout('folder-drop', TICK, () => this.look());
  }

  private point(): void {
    const [x, y] = global.get_pointer();
    const screen = this.host._screens.find((one: any) => this.isOver(one, x, y));
    if (screen && !this.read) {
      this.read = true;
      void this.readFolders(this.drag!);
    }
    if (screen && this.folders) this.show(screen, this.folders, x, y);
    else this.leave();
  }

  /** The edge of the screen that brings a hidden Dock back counts too: it feels no pointer during a drag. */
  private isOver(screen: any, x: number, y: number): boolean {
    if (!screen.dockContainer || screen.monitor.inFullscreen) return false;
    const { edge } = screen;
    if (edge && x >= edge.x && x < edge.x + edge.width && y >= edge.y && y < edge.y + edge.height) return true;
    return !this.isHidden(screen) && !isOutsideDock(screen, [x, y]);
  }

  private isHidden(screen: any): boolean {
    return !screen.dockContainer.visible || screen.dockHiding;
  }

  private async readFolders(drag: Gio.Cancellable): Promise<void> {
    const list = await readSelection(DRAG, FILES, MAX_LIST, drag);
    const present = this.settings.strv('dock-folders');
    const [uris, names]: [string[], string[]] = [[], []];
    try {
      for (const address of list ? readUriList(new TextDecoder().decode(list.toArray())) : []) {
        const file = Gio.File.new_for_uri(address);
        const info = await call<Gio.FileInfo>((done) => file.query_info_async('standard::type,standard::display-name', Gio.FileQueryInfoFlags.NONE, 0, drag, done),
          (source, result) => source.query_info_finish(result));
        if (info.get_file_type() !== Gio.FileType.DIRECTORY) return;
        if (present.includes(file.get_uri())) continue;
        uris.push(file.get_uri());
        names.push(info.get_display_name());
      }
    } catch {
      return; // The drag ended, or a file is gone.
    }
    if (uris.length === 0 || drag.is_cancelled()) return;
    this.folders = { uris, label: uris.length === 1 ? `Ajouter « ${names[0]} » au Dock` : `Ajouter ${uris.length} dossiers au Dock` };
  }

  private items(screen: any): any[] {
    return screen.dock.get_children().filter((item: any) => item.dockFocusKey);
  }

  private show(screen: any, folders: Folders, x: number, y: number): void {
    const items = this.items(screen);
    const vertical = screen.position !== 0;
    const rows = items.map((item) => [item.get_transformed_position(), item.get_transformed_size()]);
    const [along, across] = vertical ? [1, 0] : [0, 1];
    const { index, at } = insertionAt(rows.map(([position, size]) => ({ start: position[along], size: size[along] })), vertical ? y : x);
    const [position, size] = rows[Math.min(index, rows.length - 1)] ?? [screen.dock.get_transformed_position(), screen.dock.get_transformed_size()];
    if (this.place?.screen !== screen) this.leave();
    this.place = { screen, index };
    if (screen.dockCovered) screen.dockPeek = true;
    if (this.isHidden(screen)) this.host._revealDock(screen);
    else this.host._cancelDockHide(screen);
    if (!this.mark) {
      this.mark = createDockDropMark();
      Main.layoutManager.addTopChrome(this.mark);
    }
    const start = Math.round(at - THICKNESS / 2);
    const corner = vertical ? [position[across], start] : [start, position[across]];
    this.mark.set_position(corner[0]!, corner[1]!);
    this.mark.set_size(vertical ? size[across] : THICKNESS, vertical ? THICKNESS : size[across]);
    this.host._showTooltip(screen, this.mark, folders.label, corner);
  }

  private leave(): void {
    if (!this.place) return;
    const { screen } = this.place;
    this.place = null;
    this.mark?.destroy();
    this.mark = null;
    if (screen.disposed) return;
    conceal(screen.tooltip);
    this.host._queueDockHide(screen);
  }

  private drop({ uris }: Folders, { screen, index }: { screen: any; index: number }): void {
    const shown = this.items(screen).map((item) => item.dockFocusKey);
    this.settings.setStrv('dock-item-order', orderWith(this.settings.strv('dock-item-order'), shown, uris.map((uri) => `folder:${uri}`), index));
    this.settings.setStrv('dock-folders', [...this.settings.strv('dock-folders'), ...uris]);
  }
}
