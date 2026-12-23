/** The workspaces with a name: the first ones of the session, in this order. Plain data, so it can be tested with Node. */

export const WORKSPACE_NAMES = 'workspace-names';
/** The workspaces g-os can name, and send windows to. */
export const MAX_WORKSPACES = 6;
export const WORKSPACE_ICON = 'view-grid-symbolic';
const MAX_NAME = 24;

export interface NamedWorkspace {
  /** Stays the same when the name or the place changes, so that the windows can follow. */
  readonly id: number;
  readonly name: string;
  /** A symbolic icon of the theme. */
  readonly icon: string;
  /** Whether the concentration mode is on while it is in use. */
  readonly concentration: boolean;
  /** The applications pinned in its Dock; null when it has the ordinary ones. */
  readonly apps: readonly string[] | null;
  /** The address of its own wallpaper; empty when it has the ordinary one. */
  readonly picture: string;
}

export const cleanWorkspaceName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();

const isNamed = (value: any): value is NamedWorkspace => Number.isInteger(value?.id)
  && typeof value.name === 'string' && cleanWorkspaceName(value.name) !== '' && typeof value.icon === 'string' && value.icon !== '';

const readApps = (apps: unknown): string[] | null => Array.isArray(apps) ? apps.filter((app) => typeof app === 'string') : null;

/** The named workspaces of the settings; those that cannot be read are left out. */
export function readWorkspaces(text: string): NamedWorkspace[] {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isNamed).filter((one, index, all) => all.findIndex(({ id }) => id === one.id) === index)
      .slice(0, MAX_WORKSPACES)
      .map(({ id, name, icon, concentration, apps, picture }) =>
        ({ id, name, icon, concentration: concentration === true, apps: readApps(apps), picture: typeof picture === 'string' ? picture : '' })) : [];
  } catch {
    return [];
  }
}

export const newWorkspace = (named: readonly NamedWorkspace[]): NamedWorkspace =>
  ({ id: Math.max(0, ...named.map(({ id }) => id)) + 1, name: '', icon: WORKSPACE_ICON, concentration: false, apps: null, picture: '' });

/** Adds a workspace after the others, or replaces the one it was. */
export const withWorkspace = (named: readonly NamedWorkspace[], one: NamedWorkspace): NamedWorkspace[] =>
  named.some(({ id }) => id === one.id) ? named.map((other) => other.id === one.id ? one : other) : [...named, one];

/** Puts a workspace before the previous one. */
export function raised(named: readonly NamedWorkspace[], id: number): NamedWorkspace[] {
  const index = named.findIndex((one) => one.id === id);
  if (index < 1) return [...named];
  return [...named.slice(0, index - 1), named[index]!, named[index - 1]!, ...named.slice(index + 1)];
}

/**
 * Where the workspaces go when the names change, by number from 1. Each one follows its name; a new name takes the first
 * workspace without one, and those that lose theirs come after the others. Going back gives every number back.
 */
export function movedNumbers(before: readonly NamedWorkspace[], after: readonly NamedWorkspace[]): (number: number) => number {
  const followed = after.map(({ id }) => before.findIndex((one) => one.id === id));
  const free = Array.from({ length: Math.max(before.length, after.length) }, (_, index) => index).filter((index) => !followed.includes(index));
  const order = [...followed.map((index) => index < 0 ? free.shift()! : index), ...free];
  return (number) => number >= 1 && number <= order.length ? order.indexOf(number - 1) + 1 : number;
}

/** What a workspace is called, by its number from 1: its name, or "Espace 3". */
export const workspaceTitle = (named: readonly NamedWorkspace[], number: number): string => named[number - 1]?.name ?? `Espace ${number}`;

/** A workspace among others, with its number: "Espace 2 : Perso". */
export const workspaceText = (named: readonly NamedWorkspace[], number: number): string =>
  named[number - 1] ? `Espace ${number} : ${named[number - 1]!.name}` : `Espace ${number}`;
