import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { ensureActorVisibleInScrollView } from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import { ModalLayer } from '../../common/services/modal-layer.ts';
import { SEARCH_WIDTH, SearchPanel } from '../components/search-panel.ts';
import type { SearchList, SearchResult } from '../models/search-list.ts';

/** Where the window starts, and the most of the free height it takes: it grows down with what it finds. */
const TOP = 0.18;
const HEIGHT = 0.64;

/** The window of the quick search, on the screen in use. */
export class SearchPopup {
  private readonly layer = new ModalLayer((event) => this.key(event));
  private list: SearchList | null = null;

  constructor(private readonly decorate: (actor: St.Widget) => void) {}

  get isOpen(): boolean {
    return this.layer.isOpen;
  }

  close(): void {
    this.layer.close();
  }

  /** `closed` is called once the window is gone. */
  open(list: SearchList, closed: () => void): void {
    this.list = list;
    const view = mountShellView(SearchPanel, { list });
    view.instance.picked.subscribe((result) => this.pick(result));
    view.onDestroy(closed);
    const panel = view.view.node as St.BoxLayout;
    const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
    panel.set_position(Math.round(area.x + (area.width - SEARCH_WIDTH) / 2), Math.round(area.y + area.height * TOP));
    panel.set_style(`max-height: ${Math.round(area.height * HEIGHT)}px;`);
    this.layer.open(panel);
    this.decorate(panel);
    const { entry, scroll } = view.refs<{ entry: St.Entry; scroll: St.ScrollView }>();
    entry.grab_key_focus();
    view.onDestroy(effect(() => {
      const row = view.instance.selectedRow();
      if (row?.has_allocation()) ensureActorVisibleInScrollView(scroll, row);
    }));
  }

  private pick(result: SearchResult): void {
    this.close();
    result.run();
  }

  /** The keys of the list come before the field. */
  private key(event: Clutter.Event): boolean {
    const list = this.list!;
    switch (event.get_key_symbol()) {
      case Clutter.KEY_Down:
      case Clutter.KEY_Tab: list.move(1); return true;
      case Clutter.KEY_Up:
      case Clutter.KEY_ISO_Left_Tab: list.move(-1); return true;
      case Clutter.KEY_Return:
      case Clutter.KEY_KP_Enter: {
        const result = list.current();
        if (result) this.pick(result);
        return true;
      }
      default: return false;
    }
  }
}
