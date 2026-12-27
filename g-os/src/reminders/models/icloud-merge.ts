import { ruleOf, repeatOf, type Rule } from './icloud-repeat.ts';
import { atLastTime, type Reminder } from './reminder-list.ts';

/**
 * Brings the reminders of g-os and those of one iCloud list together. Plain data, tested with Node. Two rules keep both
 * safe: g-os only ever completes a reminder there, never deletes it; and what is missing there leaves g-os only once
 * the bridge has checked that it is done.
 */

/** A reminder of iCloud. */
export interface Far {
  readonly id: string;
  readonly text: string;
  /** Null without a date: g-os has no use for it. */
  readonly at: number | null;
  readonly rule: Rule | null;
}

export interface Snapshot {
  /** The list they are in. */
  readonly list: string;
  readonly reminders: readonly Far[];
  /** Among the reminders g-os knows, those that are done, deleted or in another list. */
  readonly gone: readonly string[];
}

/** What both sides last agreed on. */
export interface Link {
  readonly far: string;
  readonly at: number;
}

export interface Links {
  readonly list: string;
  readonly links: readonly Link[];
}

export type Change =
  | { readonly do: 'create'; readonly id: number; readonly text: string; readonly at: number; readonly rule: Rule | null }
  | { readonly do: 'move'; readonly id: string; readonly at: number }
  | { readonly do: 'complete'; readonly id: string };

export interface Result {
  /** The reminder that was created. */
  readonly id?: string;
  readonly error?: string;
}

export interface Merged {
  readonly reminders: readonly Reminder[];
  readonly links: Links;
  /** To do in iCloud. */
  readonly changes: readonly Change[];
}

const isLink = (value: any): value is Link => typeof value?.far === 'string' && Number.isFinite(value.at);

export function readLinks(text: string): Links {
  let read: any = null;
  try {
    read = JSON.parse(text);
  } catch {
    // Never linked.
  }
  return { list: typeof read?.list === 'string' ? read.list : '', links: Array.isArray(read?.links) ? read.links.filter(isLink) : [] };
}

/** The reminders the bridge has to look for. */
export const knownFar = (reminders: readonly Reminder[], { links }: Links): string[] =>
  [...new Set([...links.map(({ far }) => far), ...reminders.flatMap(({ far }) => far ?? [])])];

/** iCloud keeps whole seconds. */
const same = (a: number, b: number): boolean => Math.abs(a - b) < 1000;

/** The reminder of iCloud as g-os shows it. One that comes back in a way g-os does not know is shown for its next time only. */
function shown({ text, rule }: Far, at: number): Pick<Reminder, 'text' | 'at' | 'repeat'> {
  const repeat = rule && repeatOf(rule, new Date(at));
  return { text: text.trim() || 'Rappel', at, ...repeat && { repeat } };
}

/** Whether completing it there would also end times that g-os does not show. */
const isForeign = ({ rule, at }: Far): boolean => rule !== null && at !== null && !repeatOf(rule, new Date(at));

/** The moment of a reminder of g-os, unless it only went from one missed time to the next one. */
const movedHere = (mine: Reminder, link: Link, now: Date): boolean =>
  !same(mine.at, link.at) && !same(atLastTime([{ ...mine, at: link.at }], now)[0]!.at, mine.at);

export function merge(local: readonly Reminder[], before: Links, { list, reminders: there, gone }: Snapshot, now: Date): Merged {
  // Another list, or another account: nothing is known of it yet, and what is missing there was never in it.
  const fresh = before.list !== list;
  const ours = fresh ? local.map(({ far: _far, ...reminder }): Reminder => reminder) : [...local];
  const linkOf = new Map((fresh ? [] : before.links).map((link) => [link.far, link]));
  const changes: Change[] = [];
  let id = Math.max(0, ...local.map((reminder) => reminder.id));

  for (const far of there) {
    const { id: name, at } = far;
    const link = linkOf.get(name);
    let place = ours.findIndex((reminder) => reminder.far === name);
    // Its date was taken away: nothing left to remind of.
    if (at === null) {
      if (place >= 0) ours.splice(place, 1);
      linkOf.delete(name);
      continue;
    }
    if (place < 0 && link && same(link.at, at)) {
      // Answered here. What g-os only shows for its next time waits for iCloud to give the following one.
      if (!isForeign(far)) changes.push({ do: 'complete', id: name });
      continue;
    }
    // Written here and there alike, or made by an exchange that was cut short: it is the same one.
    if (place < 0) place = ours.findIndex((reminder) => !reminder.far && same(reminder.at, at) && reminder.text === shown(far, at).text);
    const mine = ours[place];
    if (mine && link && movedHere(mine, link, now) && (same(link.at, at) || mine.at > at)) {
      ours[place] = { ...shown(far, mine.at), id: mine.id, far: name };
      changes.push({ do: 'move', id: name, at: mine.at });
      continue;
    }
    // The missed times are not shown again: `mine` may be at a later one than iCloud.
    const kept = mine && (same(mine.at, at) || (link && same(link.at, at))) ? mine.at : at;
    const taken: Reminder = { ...shown(far, kept), id: mine?.id ?? ++id, far: name };
    if (mine) ours[place] = taken;
    else ours.push(taken);
    linkOf.set(name, { far: name, at });
  }

  const over = new Set(fresh ? [] : gone);
  for (const name of over) linkOf.delete(name);
  const reminders = ours.filter(({ far }) => !far || !over.has(far)).sort((a, b) => a.at - b.at);
  for (const { id: number, text, at, repeat, far } of reminders) {
    const rule = repeat ? ruleOf(repeat) : null;
    // Those already over are waiting for an answer here: no need to ring there too.
    if (!far && at > now.getTime() && (!repeat || rule)) changes.push({ do: 'create', id: number, text, at, rule });
  }
  return { reminders, links: { list, links: [...linkOf.values()] }, changes };
}

/** Once iCloud has answered: what it did is agreed on, and what it could not do is asked again next time. */
export function confirm(local: readonly Reminder[], { list, links }: Links, changes: readonly Change[], results: readonly Result[]): Omit<Merged, 'changes'> {
  const reminders = [...local];
  const linkOf = new Map(links.map((link) => [link.far, link]));
  changes.forEach((change, index) => {
    const result = results[index];
    if (!result || result.error) return;
    if (change.do === 'complete') linkOf.delete(change.id);
    else if (change.do === 'move') linkOf.set(change.id, { far: change.id, at: change.at });
    else if (result.id) {
      // Answered or removed in the meantime, it only leaves its link: the next exchange completes it there.
      linkOf.set(result.id, { far: result.id, at: change.at });
      const place = reminders.findIndex(({ id, text, far }) => id === change.id && text === change.text && !far);
      if (place >= 0) reminders[place] = { ...reminders[place]!, far: result.id };
    }
  });
  return { reminders, links: { list, links: [...linkOf.values()] } };
}
