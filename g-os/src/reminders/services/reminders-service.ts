import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { syncGalleryBlur } from '../../blur/services/gallery-blur.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { lateText, readReminders, ReminderList, SNOOZES, withReminder, type Reminder } from '../models/reminder-list.ts';
import { whenText } from '../models/reminder-text.ts';
import { RemindersPopup } from './reminders-popup.ts';

const BINDING = 'reminders-new';
const REMINDERS = 'reminders';
const ICON = 'alarm-symbolic';
const MODES = Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP;
/** The clock tells every minute, and when the computer wakes up; closer than this, the exact moment is waited for. */
const NEAR = 60_000;

/** Reminders written in a sentence. One is kept until its notification is closed, whatever happens to the session. */
export class RemindersService implements Service {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private readonly list = new ReminderList();
  /** The reminders already shown. */
  private readonly shown = new Set<number>();
  private source: MessageTray.Source | null = null;
  private readonly popup = new RemindersPopup(this.list, ({ text, at }) => {
    this.write(withReminder(this.list.reminders(), text, at));
    this.tell(whenText(at, new Date()));
  }, (id) => this.remove(id), (panel) => syncGalleryBlur(panel, this.settings));

  constructor(private readonly settings: SettingsService, private readonly clock: ClockService) {}

  start(): void {
    const { settings, scope } = this;
    settings.watch([REMINDERS], () => this.read(), scope);
    scope.connect(this.clock.time!, 'notify::clock', () => this.check());
    Main.wm.addKeybinding(BINDING, settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, () => this.toggle());
    scope.add(() => Main.wm.removeKeybinding(BINDING));
    this.read();
  }

  stop(): void {
    this.scope.dispose();
    this.tasks.destroy();
    this.popup.close();
    // The reminders still shown come back with g-os.
    this.source?.destroy(MessageTray.NotificationDestroyedReason.SOURCE_CLOSED);
  }

  /** Shows the window that writes a reminder, or hides it. */
  toggle(): void {
    this.popup.toggle();
  }

  private read(): void {
    const reminders = readReminders(this.settings.string(REMINDERS));
    this.list.reminders.set(reminders);
    // The number of a reminder that is gone can be given again.
    for (const id of this.shown) if (!reminders.some((reminder) => reminder.id === id)) this.shown.delete(id);
    this.check();
  }

  private write(reminders: readonly Reminder[]): void {
    this.settings.setString(REMINDERS, JSON.stringify(reminders));
    this.read();
  }

  private remove(id: number): void {
    this.write(this.list.reminders().filter((reminder) => reminder.id !== id));
  }

  private check(): void {
    const now = Date.now();
    const waiting = this.list.reminders().filter(({ id }) => !this.shown.has(id));
    for (const reminder of waiting.filter(({ at }) => at <= now)) this.show(reminder);
    const next = waiting.find(({ at }) => at > now);
    if (next && next.at - now <= NEAR) this.tasks.timeout('next', next.at - now, () => this.check());
    else this.tasks.cancel('next');
  }

  private show(reminder: Reminder): void {
    const { id, text } = reminder;
    this.shown.add(id);
    const source = this.tray();
    // Asked for by the user: it stays on the screen, even in the concentration mode.
    const notification = new MessageTray.Notification({
      source, title: text, body: lateText(reminder, new Date()), iconName: ICON, urgency: MessageTray.Urgency.CRITICAL,
      sound: new MessageTray.Sound(null, 'alarm-clock-elapsed'),
    });
    for (const { label, minutes } of SNOOZES) {
      notification.addAction(label, () => this.write(withReminder(this.list.reminders(), text, new Date(Date.now() + minutes * 60_000))));
    }
    notification.connect('destroy', (_notification, reason) => {
      if (reason === MessageTray.NotificationDestroyedReason.DISMISSED) this.remove(id);
    });
    source.addNotification(notification);
  }

  private tray(): MessageTray.Source {
    if (this.source) return this.source;
    const source = this.source = new MessageTray.Source({ title: 'Rappels', iconName: ICON });
    source.connect('destroy', () => { this.source = null; });
    Main.messageTray.add(source);
    return source;
  }

  private tell(moment: string): void {
    (Main.osdWindowManager as any).showOne(Main.layoutManager.currentMonitor!.index, Gio.ThemedIcon.new(ICON), `Rappel : ${moment}`);
  }
}
