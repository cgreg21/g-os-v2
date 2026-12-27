import { computed, signal, readList } from 'gnome-extension-framework/runtime';
import { readReminder, untilText, whenText, type ReadReminder } from './reminder-text.ts';
import { isRepeat, nextAfter, repeatText, type Repeat } from './repeat.ts';

export interface Reminder {
  readonly id: number;
  readonly text: string;
  /** In milliseconds since 1970: the time to come, or the one that is not answered yet. */
  readonly at: number;
  readonly repeat?: Repeat;
  /** The same reminder in iCloud, once it is there too. */
  readonly far?: string;
}

const isReminder = (value: any): value is Reminder =>
  Number.isInteger(value?.id) && typeof value.text === 'string' && value.text !== '' && Number.isFinite(value.at)
  && (value.repeat === undefined || isRepeat(value.repeat)) && (value.far === undefined || typeof value.far === 'string');

/** The reminders of the settings, the next one first; those that cannot be read are left out. */
export const readReminders = (text: string): Reminder[] => readList(text, isReminder).sort((a, b) => a.at - b.at);

export function withReminder(reminders: readonly Reminder[], { text, at, repeat }: ReadReminder): Reminder[] {
  const id = Math.max(0, ...reminders.map((reminder) => reminder.id)) + 1;
  return [...reminders, { id, text, at: at.getTime(), ...repeat && { repeat } }].sort((a, b) => a.at - b.at);
}

const nextOf = ({ at, repeat }: Reminder, now: Date): Date | null => repeat ? nextAfter(repeat, new Date(at), now) : null;

/** Once a reminder is answered: gone, or waiting for its next time. */
export const withoutReminder = (reminders: readonly Reminder[], id: number, now: Date): Reminder[] => reminders.flatMap((reminder) => {
  if (reminder.id !== id) return [reminder];
  const next = nextOf(reminder, now);
  return next ? [{ ...reminder, at: next.getTime() }] : [];
});

/**
 * The reminders at their last time that is over: the times missed before it are not shown one by one. Those that come
 * back within the day wait for an answer instead, not to ring all night long.
 */
export function atLastTime(reminders: readonly Reminder[], now: Date): readonly Reminder[] {
  let moved = false;
  const last = reminders.map((reminder) => {
    const { repeat } = reminder;
    if (!repeat || repeat.unit === 'minute' || reminder.at > now.getTime()) return reminder;
    let at = new Date(reminder.at);
    for (let next = nextAfter(repeat, at, at); next <= now; next = nextAfter(repeat, at, at)) at = next;
    if (at.getTime() === reminder.at) return reminder;
    moved = true;
    return { ...reminder, at: at.getTime() };
  });
  return moved ? last : reminders;
}

const SNOOZES = [{ label: 'Dans 10 min', minutes: 10 }, { label: 'Dans 1 h', minutes: 60 }, { label: 'Demain', minutes: 24 * 60 }] as const;

/** How long a reminder can be put off: not until its own next time. */
export function snoozes(reminder: Reminder, now: Date) {
  const next = nextOf(reminder, now);
  return SNOOZES.filter(({ minutes }) => !next || now.getTime() + minutes * 60_000 < next.getTime());
}

/** "Demain à 15:00", or "Tous les mardis à 20:00". */
export const momentText = ({ at, repeat }: Pick<ReadReminder, 'at' | 'repeat'>, now: Date): string => repeat ? repeatText(repeat, at) : whenText(at, now);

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
    const [found, now] = [this.found.get(), this.now.get()];
    return found ? `${momentText(found, now)}  ·  ${untilText(found.at, now)}` : '';
  });
  readonly lines = computed(() => {
    const now = this.now.get();
    return this.reminders.get().map((reminder) => {
      const { id, text, repeat } = reminder;
      const at = new Date(reminder.at);
      const next = at > now ? at : nextOf(reminder, now);
      return { id, text, when: `${momentText({ at, repeat }, now)}  ·  ${next ? untilText(next, now) : 'passé'}` };
    });
  });

  open(sentence = ''): void {
    this.type(sentence);
  }

  type(text: string): void {
    this.now.set(new Date());
    this.typed.set(text);
  }
}
