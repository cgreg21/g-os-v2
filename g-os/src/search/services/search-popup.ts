import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { mountShellView, ShellModal } from 'gnome-extension-framework/ui';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import { SearchPanel } from '../components/search-panel.ts';
import type { SearchList, SearchResult } from '../models/search-list.ts';

/** Where the window starts, and the most it takes of the free height: it grows down with what it finds. */
const PLACE = { top: 0.18, height: 0.64 };

/** The window of the quick search, on the screen in use. */
export class SearchPopup {
  private readonly modal = new ShellModal((event) => this.key(event));
  private list: SearchList | null = null;

  constructor(private readonly decorate: (actor: St.Widget) => void) {}

  get isOpen(): boolean {
    return this.modal.isOpen;
  }

  close(): void {
    this.modal.close();
  }

  /** `closed` is called once the window is gone. */
  open(list: SearchList, closed: () => void): void {
    this.list = list;
    const view = mountShellView(SearchPanel, { list });
    view.instance.picked.subscribe((result) => this.pick(result));
    view.onDestroy(closed);
    const panel = view.view.node as St.BoxLayout;
    settleChildStyles(panel);
    this.modal.open(panel, PLACE);
    this.decorate(panel);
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
