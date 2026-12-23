import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { mountShellView } from 'gnome-extension-framework/ui';
import { ModalLayer } from '../../common/services/modal-layer.ts';
import { REMINDERS_WIDTH, RemindersPanel } from '../components/reminders-panel.ts';
import type { ReminderList } from '../models/reminder-list.ts';
import type { ReadReminder } from '../models/reminder-text.ts';

/** The most of the free height the window takes, and where it starts: it grows down as the reminders do. */
const HEIGHT = 0.6;
const TOP = 0.2;

/** The window of the reminders, on the screen in use. */
export class RemindersPopup {
  private readonly layer = new ModalLayer((event) => this.key(event));

  constructor(
    private readonly list: ReminderList,
    private readonly added: (reminder: ReadReminder) => void,
    private readonly removed: (id: number) => void,
    private readonly decorate: (actor: St.Widget) => void,
  ) {}

  toggle(): void {
    if (this.layer.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.layer.close();
  }

  /** Opens the window, on a sentence already begun if there is one. */
  open(sentence = ''): void {
    this.list.open();
    const view = mountShellView(RemindersPanel, { list: this.list });
    view.instance.removed.subscribe((id) => this.removed(id));
    const panel = view.view.node as St.BoxLayout;
    const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
    this.layer.open(panel);
    panel.height = Math.min(panel.get_preferred_height(REMINDERS_WIDTH)[1]!, Math.round(area.height * HEIGHT));
    panel.set_position(Math.round(area.x + (area.width - REMINDERS_WIDTH) / 2), Math.round(area.y + area.height * TOP));
    this.decorate(panel);
    const { entry } = view.refs<{ entry: St.Entry }>();
    entry.text = sentence;
    entry.grab_key_focus();
    entry.clutter_text.set_selection(-1, -1);
  }

  private key(event: Clutter.Event): boolean {
    if (![Clutter.KEY_Return, Clutter.KEY_KP_Enter].includes(event.get_key_symbol())) return false;
    const found = this.list.found();
    if (found) {
      this.close();
      this.added(found);
    }
    return true;
  }
}
