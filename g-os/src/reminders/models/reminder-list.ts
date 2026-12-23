import { computed, signal } from 'gnome-extension-framework/runtime';
import { readReminder, untilText, whenText } from './reminder-text.ts';

export interface Reminder {
  readonly id: number;
  readonly text: string;
  /** In milliseconds since 1970. */
  readonly at: number;
}

const isReminder = (value: any): value is Reminder =>
  Number.isInteger(value?.id) && typeof value.text === 'string' && value.text !== '' && Number.isFinite(value.at);

/** The reminders of the settings, the next one first; those that cannot be read are left out. */
export function readReminders(text: string): Reminder[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isReminder).sort((a, b) => a.at - b.at) : [];
  } catch {
    return [];
  }
}

export function withReminder(reminders: readonly Reminder[], text: string, at: Date): Reminder[] {
  const id = Math.max(0, ...reminders.map((reminder) => reminder.id)) + 1;
  return [...reminders, { id, text, at: at.getTime() }].sort((a, b) => a.at - b.at);
}

/** Put off by so many minutes. */
export const SNOOZES = [{ label: 'Dans 10 min', minutes: 10 }, { label: 'Dans 1 h', minutes: 60 }, { label: 'Demain', minutes: 24 * 60 }] as const;

/** A reminder shown later than this was missed: the computer was off, asleep or locked. */
const LATE = 2 * 60_000;

/** The body of the notification: when it was for, if that is over. */
export const lateText = ({ at }: Reminder, now: Date): string =>
  now.getTime() - at > LATE ? `C’était prévu : ${whenText(new Date(at), now).replace(/^(Hier|Aujourd)/, (word) => word.toLowerCase())}` : '';

/** What the window shows: the sentence being typed, the moment found in it, and the reminders to come. */
export class ReminderList {
  readonly typed = signal('');
  readonly reminders = signal<readonly Reminder[]>([]);
  readonly now = signal(new Date());

  readonly found = computed(() => readReminder(this.typed.get(), this.now.get()));
  /** The moment found, in words. */
  readonly moment = computed(() => {
    const at = this.found.get()?.at;
    return at ? `${whenText(at, this.now.get())}  ·  ${untilText(at, this.now.get())}` : '';
  });
  readonly lines = computed(() => {
    const now = this.now.get();
    return this.reminders.get().map(({ id, text, at }) => {
      const date = new Date(at);
      return { id, text, when: `${whenText(date, now)}  ·  ${date > now ? untilText(date, now) : 'passé'}` };
    });
  });

  open(): void {
    this.typed.set('');
    this.now.set(new Date());
  }

  type(text: string): void {
    this.now.set(new Date());
    this.typed.set(text);
  }
}
