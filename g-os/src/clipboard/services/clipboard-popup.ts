import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { ensureActorVisibleInScrollView } from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import { ModalLayer } from '../../common/services/modal-layer.ts';
import { CLIPBOARD_HEIGHT, CLIPBOARD_WIDTH, ClipboardPanel } from '../components/clipboard-panel.ts';
import type { ClipboardEntry, ClipboardHistory } from '../models/clipboard-history.ts';

/** The copies, the texts and the colours, in the middle of the screen in use. */
export class ClipboardPopup {
  private readonly layer = new ModalLayer((event) => this.key(event));

  constructor(
    private readonly history: ClipboardHistory,
    private readonly picked: (entry: ClipboardEntry) => void,
    private readonly reminded: (entry: ClipboardEntry) => void,
    private readonly decorate: (actor: St.Widget) => void,
  ) {}

  toggle(): void {
    if (this.layer.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.layer.close();
  }

  private open(): void {
    this.history.open();
    const view = mountShellView(ClipboardPanel, { history: this.history });
    view.instance.picked.subscribe((entry) => this.pick(entry));
    view.instance.reminded.subscribe((entry) => this.remind(entry));
    const panel = view.view.node as St.BoxLayout;
    const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
    panel.set_position(Math.round(area.x + (area.width - CLIPBOARD_WIDTH) / 2), Math.round(area.y + (area.height - CLIPBOARD_HEIGHT) / 2));
    this.layer.open(panel);
    this.decorate(panel);
    const { search, scroll } = view.refs<{ search: St.Entry; scroll: St.ScrollView }>();
    search.grab_key_focus();
    view.onDestroy(effect(() => {
      const row = view.instance.selectedRow();
      if (row?.has_allocation()) ensureActorVisibleInScrollView(scroll, row);
    }));
  }

  private pick(entry: ClipboardEntry): void {
    this.close();
    this.picked(entry);
  }

  private remind(entry: ClipboardEntry): void {
    this.close();
    this.reminded(entry);
  }

  /** The keys of the list come before the search field. */
  private key(event: Clutter.Event): boolean {
    const { history } = this;
    const entry = history.current();
    switch (event.get_key_symbol()) {
      case Clutter.KEY_Down: history.move(1); return true;
      case Clutter.KEY_Up: history.move(-1); return true;
      case Clutter.KEY_Return:
      case Clutter.KEY_KP_Enter:
        if (entry) this.pick(entry);
        return true;
      case Clutter.KEY_Tab: history.turn(1); return true;
      case Clutter.KEY_ISO_Left_Tab: history.turn(-1); return true;
      case Clutter.KEY_r:
        if (!(event.get_state() & Clutter.ModifierType.CONTROL_MASK)) return false;
        if (entry && history.isSentence(entry)) this.remind(entry);
        return true;
      case Clutter.KEY_p:
      case Clutter.KEY_g:
        if (!(event.get_state() & Clutter.ModifierType.CONTROL_MASK)) return false;
        if (!entry || history.tab() !== 'copies') return true;
        if (event.get_key_symbol() === Clutter.KEY_p) history.togglePin(entry.id);
        else if (!entry.image) {
          history.keep(entry);
          history.show('texts');
        }
        return true;
      case Clutter.KEY_Delete:
        // In a search, the key edits the text.
        if (history.query() || !entry) return false;
        history.remove(entry.id);
        return true;
      default: return false;
    }
  }
}
