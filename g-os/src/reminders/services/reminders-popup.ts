import Clutter from 'gi://Clutter';
import type St from 'gi://St';
import { mountShellView, ShellModal } from 'gnome-extension-framework/ui';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import { RemindersPanel } from '../components/reminders-panel.ts';
import type { ReminderList } from '../models/reminder-list.ts';
import type { ReadReminder } from '../models/reminder-text.ts';

/** Where the window starts, and the most it takes of the free height: it grows down as the reminders do. */
const PLACE = { top: 0.2, height: 0.6 };

/** The window of the reminders, on the screen in use. */
export class RemindersPopup {
  private readonly modal = new ShellModal((event) => this.key(event));

  constructor(
    private readonly list: ReminderList,
    private readonly added: (reminder: ReadReminder) => void,
    private readonly removed: (id: number) => void,
    private readonly decorate: (actor: St.Widget) => void,
  ) {}

  toggle(): void {
    if (this.modal.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.modal.close();
  }

  /** Opens the window, on a sentence already begun if there is one. */
  open(sentence = ''): void {
    this.list.open(sentence);
    const view = mountShellView(RemindersPanel, { list: this.list, sentence });
    view.instance.removed.subscribe((id) => this.removed(id));
    const panel = view.view.node as St.BoxLayout;
    settleChildStyles(panel);
    this.modal.open(panel, PLACE);
    this.decorate(panel);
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
