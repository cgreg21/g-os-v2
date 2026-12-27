import { readRecord, isRecord } from 'gnome-extension-framework/runtime';

/** Profiles: every g-os setting under a name. Plain data, so it can be tested with Node. */

/** The settings of a profile, as GVariant texts. A key that is not there has its default value. */
export type ProfileSettings = Readonly<Record<string, string>>;

export interface ProfileContent {
  readonly name: string;
  readonly settings: ProfileSettings;
}

export interface Profile extends ProfileContent {
  /** The name of its file in the store. */
  readonly id: string;
}

const APP = 'g-os';
const VERSION = 1;
const MAX_NAME = 60;
/** The state of the widgets: the text of the notes, the tasks… */
export const STATE_KEY = 'widget-state';

/** What belongs to this computer, this session or the work of the user, and not to the look of g-os: never saved, restored or reset. */
export const SESSION_KEYS: ReadonlySet<string> = new Set([
  'widget-monitors', 'widget-stack-shown', 'widget-errors', 'widget-catalog-revision', 'widget-manager-request',
  'window-button-layout-backup', 'background-apps-detected', 'panel-collapse-detected', 'keyboards-known', 'keyboard-layouts',
  'tiling-edge-turned-off', 'wallpaper-period', 'wallpaper-backup', 'tiling-saved-layouts', 'window-memory-places', 'app-rules', 'workspace-names', 'reminders',
  'reminders-icloud', 'reminders-icloud-links', 'reminders-icloud-state',
  'concentration-active', 'concentration-automatic', 'concentration-undo', 'accent-state', 'theme-auto-last', 'theme-place', 'picked-colors', 'clipboard-snippets',
  'companion-enabled', 'companion-devices', 'companion-deck', 'companion-pairing',
]);


export const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

/** `name`, or `name (2)`, `name (3)`… when it is taken. */
export function freeName(name: string, taken: readonly string[]): string {
  if (!taken.includes(name)) return name;
  let index = 2;
  while (taken.includes(`${name} (${index})`)) index += 1;
  return `${name} (${index})`;
}

export function profileText({ name, settings }: ProfileContent): string {
  return `${JSON.stringify({ app: APP, version: VERSION, name, settings }, null, 2)}\n`;
}

/** Reads the text of a file. The values are checked against the schema when the profile is applied. */
export function readProfile(text: string): ProfileContent {
  const value = readRecord(text);
  if (value.app !== APP || !isRecord(value.settings)) throw new Error('Ce fichier n’est pas une sauvegarde de g-os');
  if (value.version !== VERSION) throw new Error('Cette sauvegarde vient d’une autre version de g-os');
  const settings = Object.entries(value.settings).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !SESSION_KEYS.has(entry[0]));
  return { name: cleanName(String(value.name ?? '')) || 'Profil importé', settings: Object.fromEntries(settings) };
}

/** Whether two configurations are the same. What the widgets store is their content, not a setting. */
export function sameSettings(a: ProfileSettings, b: ProfileSettings): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.delete(STATE_KEY);
  return [...keys].every((key) => a[key] === b[key]);
}

/** The state of the widgets placed in `instances` only. */
export function stateOf(state: string, instances: string): string {
  const ids = new Set(Object.values(readRecord(`{"list":${instances || '[]'}}`).list ?? []).map((instance: any) => instance?.id));
  return JSON.stringify(Object.fromEntries(Object.entries(readRecord(state)).filter(([id]) => ids.has(id))));
}

/** The saved state added to the current one, which wins: a profile never replaces a note written since. */
export function mergeState(saved: string, current: string): string {
  return JSON.stringify({ ...readRecord(saved), ...readRecord(current) });
}
