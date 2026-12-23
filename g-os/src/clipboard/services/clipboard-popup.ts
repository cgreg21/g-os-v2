import Clutter from 'gi://Clutter';
import type GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import { ensureActorVisibleInScrollView } from 'resource:///org/gnome/shell/misc/animationUtils.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import { appear, disappear } from '../../common/services/motion.ts';
import { CLIPBOARD_HEIGHT, CLIPBOARD_WIDTH, ClipboardPanel } from '../components/clipboard-panel.ts';
import type { ClipboardEntry, ClipboardHistory } from '../models/clipboard-history.ts';

/**
 * The list of the copies, in the middle of the screen in use. It holds the keyboard and the pointer while it is open; a
 * click elsewhere closes it.
 */
export class ClipboardPopup {
  private layer: St.Widget | null = null;
  private grab: Clutter.Grab | null = null;

  constructor(
    private readonly history: ClipboardHistory,
    private readonly picked: (entry: ClipboardEntry) => void,
    private readonly decorate: (actor: St.Widget) => void,
  ) {}

  toggle(): void {
    if (this.layer) this.close();
    else this.open();
  }

  private open(): void {
    this.history.open();
    const view = mountShellView(ClipboardPanel, { history: this.history });
    view.instance.picked.subscribe((entry) => this.pick(entry));
    const panel = view.view.node as St.BoxLayout;
    const layer = new St.Widget({ reactive: true, width: global.stage.width, height: global.stage.height });
    layer.add_child(panel);
    const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
    panel.set_position(Math.round(area.x + (area.width - CLIPBOARD_WIDTH) / 2), Math.round(area.y + (area.height - CLIPBOARD_HEIGHT) / 2));
    Main.layoutManager.uiGroup.add_child(layer);
    this.grab = Main.pushModal(layer, { actionMode: Shell.ActionMode.POPUP });
    this.layer = layer;
    layer.connect('captured-event', (_layer, event) => this.handle(event, panel));
    this.decorate(panel);
    appear(panel);
    const { search, scroll } = view.refs<{ search: St.Entry; scroll: St.ScrollView }>();
    search.grab_key_focus();
    view.onDestroy(effect(() => {
      const row = view.instance.selectedRow();
      if (row?.has_allocation()) ensureActorVisibleInScrollView(scroll, row);
    }));
  }

  close(): void {
    const { layer, grab } = this;
    if (!layer || !grab) return;
    this.layer = null;
    this.grab = null;
    Main.popModal(grab);
    layer.reactive = false;
    disappear(layer, () => layer.destroy());
  }

  private pick(entry: ClipboardEntry): void {
    this.close();
    this.picked(entry);
  }

  /** The keys of the list come before the search field; a press outside the panel closes it. */
  private handle(event: Clutter.Event, panel: Clutter.Actor): boolean {
    const type = event.type();
    if (type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN) {
      const target = global.stage.get_event_actor(event);
      if (target && panel.contains(target)) return Clutter.EVENT_PROPAGATE;
      this.close();
      return Clutter.EVENT_STOP;
    }
    return type === Clutter.EventType.KEY_PRESS && this.key(event) ? Clutter.EVENT_STOP : Clutter.EVENT_PROPAGATE;
  }

  private key(event: Clutter.Event): boolean {
    const { history } = this;
    const entry = history.current();
    switch (event.get_key_symbol()) {
      case Clutter.KEY_Escape: this.close(); return true;
      case Clutter.KEY_Down: history.move(1); return true;
      case Clutter.KEY_Up: history.move(-1); return true;
      case Clutter.KEY_Return:
      case Clutter.KEY_KP_Enter:
        if (entry) this.pick(entry);
        return true;
      case Clutter.KEY_p:
        if (!(event.get_state() & Clutter.ModifierType.CONTROL_MASK)) return false;
        if (entry) history.togglePin(entry.id);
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
