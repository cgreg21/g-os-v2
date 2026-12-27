import { plainLabel } from './menu-tree.ts';

/** Roles of AT-SPI, the accessibility bus: the numbers of `AtspiRole`. */
export const ROLE = { checkItem: 8, menu: 33, menuBar: 34, menuItem: 35, radioItem: 45, separator: 50, tearoff: 59 } as const;

/** Lists, tables, texts and documents: a menu bar is never inside, and they can hold thousands of objects. */
const LEAVES = new Set([ROLE.menu, 7, 11, 26, 27, 29, 31, 37, 40, 42, 43, 44, 50, 54, 55, 60, 61, 62, 63, 65, 66, 82, 95]);
export const mayHoldMenuBar = (role: number): boolean => !LEAVES.has(role);

const CHECKED = 4, ENABLED = 8, SENSITIVE = 24, VISIBLE = 30;
const has = (states: readonly number[], bit: number) => ((states[bit >> 5] ?? 0) >>> (bit & 31) & 1) === 1;

export interface AccessibleEntry {
  readonly name: string;
  readonly role: number;
  /** The two 32-bit words of its states. */
  readonly states: readonly number[];
  /** `letter;<Alt>path;<Primary>shortcut`, the way GTK writes it. */
  readonly binding: string;
}

/** The DBusMenu properties of an entry of a menu; null for what is not one, or is hidden. */
export function accessibleProperties({ name, role, states, binding }: AccessibleEntry): Record<string, any> | null {
  if (role === ROLE.tearoff || !has(states, VISIBLE)) return null;
  if (role === ROLE.separator) return { type: 'separator' };
  if (!name.trim()) return null;
  const properties: Record<string, any> = { label: plainLabel(name), enabled: has(states, ENABLED) && has(states, SENSITIVE) };
  if (role === ROLE.menu) properties['children-display'] = 'submenu';
  if (role === ROLE.checkItem || role === ROLE.radioItem) {
    properties['toggle-type'] = role === ROLE.radioItem ? 'radio' : 'checkmark';
    properties['toggle-state'] = has(states, CHECKED) ? 1 : 0;
  }
  const accelerator = binding.split(';')[2];
  if (accelerator) properties.accel = accelerator;
  return properties;
}

/** Among the windows of an application, the one that has this title, else the active one, else the first. */
export function pickFrame<T extends { name: string; states: readonly number[] }>(frames: readonly T[], title: string): T[] {
  const rank = (frame: T) => (frame.name === title ? 0 : has(frame.states, 1) ? 1 : 2);
  return [...frames].sort((a, b) => rank(a) - rank(b));
}
