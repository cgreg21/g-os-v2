/** The things to open of a widget, as its preferences store them. Plain data, so it can be tested with Node. */

export const LAUNCHER_KINDS = ['app', 'folder', 'site', 'command'] as const;
export type LauncherKind = typeof LAUNCHER_KINDS[number];

export interface Launcher {
  readonly kind: LauncherKind;
  /** A desktop file, the URI of a folder, the address of a site, or a command. */
  readonly target: string;
  /** Empty for the name of what it opens. */
  readonly name: string;
  /** An icon of the theme or the URI of a picture; empty for the icon of what it opens. */
  readonly icon: string;
}

export const LAUNCHER_LIMIT = 24;
/** The stored text of a full list, at most. */
export const LAUNCHERS_LENGTH = 16384;

const text = (value: unknown, length: number): string => (typeof value === 'string' ? value.trim().slice(0, length) : '');

export function readLaunchers(stored: unknown): Launcher[] {
  let values: unknown;
  try {
    values = JSON.parse(String(stored));
  } catch {
    return [];
  }
  if (!Array.isArray(values)) return [];
  return values.flatMap((value): Launcher[] => {
    const target = text(value?.target, 2048);
    return LAUNCHER_KINDS.includes(value?.kind) && target
      ? [{ kind: value.kind, target, name: text(value.name, 80), icon: text(value.icon, 2048) }] : [];
  }).slice(0, LAUNCHER_LIMIT);
}

export const writeLaunchers = (launchers: readonly Launcher[]): string => JSON.stringify(launchers);

/** The address of a site as it is typed: « gnome.org » is enough. Empty when it is not one. */
export function siteAddress(typed: string): string {
  const value = typed.trim();
  if (!value || /\s/.test(value)) return '';
  const address = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  return /^https?:\/\/[^/]+/i.test(address) ? address : '';
}

/** The name of a launcher that has none, from its target alone; an application has its own. */
export function targetName({ kind, target }: Pick<Launcher, 'kind' | 'target'>): string {
  if (kind === 'site') return target.replace(/^https?:\/\/(www\.)?/i, '').replace(/[/?#:].*$/, '');
  if (kind === 'command') return target.split(/\s+/)[0]!.replace(/^.*\//, '');
  const last = target.replace(/^file:\/\//, '').replace(/\/+$/, '').replace(/^.*\//, '').replace(/\.desktop$/, '');
  try {
    return decodeURIComponent(last) || '/';
  } catch {
    return last;
  }
}

/** Moves the launcher at `index` one place up. */
export function raiseLauncher(launchers: readonly Launcher[], index: number): Launcher[] {
  const next = [...launchers];
  if (index > 0 && index < next.length) next.splice(index - 1, 2, next[index]!, next[index - 1]!);
  return next;
}
