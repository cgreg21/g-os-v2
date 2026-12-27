/** The keyboards of this computer, and the layout each one is used with. */

export interface Keyboard {
  /** The same each time it is plugged in: its maker and its model. */
  readonly id: string;
  readonly title: string;
  /** It is also a mouse, or says it is a keyboard while it is only a mouse. */
  readonly pointer: boolean;
}

export interface DeviceFacts {
  readonly name: string;
  readonly vendor: number;
  readonly product: number;
  /** Keys it has, as the kernel writes them: hexadecimal words, the first keys in the last one. */
  readonly keys: string;
  readonly pointer: boolean;
}

/** Layout of each keyboard, as "xkb:us+alt-intl". */
export type KeyboardLayouts = Readonly<Record<string, string>>;

/** Bits of the letters in the key codes of the kernel: the three rows from Q, A and Z. */
const LETTERS = [[16, 25], [30, 38], [44, 50]] as const;
const BUILT_IN = /^AT (?:Translated|Raw)\b/;

function hasLetters(keys: string): boolean {
  const word = keys.trim().split(/\s+/).at(-1) ?? '';
  if (!/^[0-9a-f]+$/i.test(word)) return false;
  const bits = BigInt(`0x${word}`);
  return LETTERS.every(([first, last]) => {
    for (let code = first; code <= last; code++) if (!(bits >> BigInt(code) & 1n)) return false;
    return true;
  });
}

const hex = (value: number): string => value.toString(16).padStart(4, '0');

/** The keyboard behind a device, or null for what only has a few keys: power button, headset, volume keys. */
export function keyboardOf({ name, vendor, product, keys, pointer }: DeviceFacts): Keyboard | null {
  if (!hasLetters(keys)) return null;
  const title = name.replace(/\s+/g, ' ').trim();
  return {
    id: vendor || product ? `${hex(vendor)}:${hex(product)}` : title,
    title: BUILT_IN.test(title) ? 'Clavier de l’ordinateur' : title || 'Clavier', pointer,
  };
}

/** Adds keyboards to the known ones, the first name of each kept: one keyboard is often several devices. */
export function rememberKeyboards(known: readonly Keyboard[], found: readonly Keyboard[]): Keyboard[] {
  const all = new Map(known.map((keyboard) => [keyboard.id, keyboard]));
  for (const keyboard of found) if (!all.has(keyboard.id)) all.set(keyboard.id, keyboard);
  return [...all.values()];
}

export function readKeyboards(text: string): Keyboard[] {
  try {
    const list: unknown = JSON.parse(text);
    if (!Array.isArray(list)) return [];
    return list.filter((one) => typeof one?.id === 'string' && typeof one.title === 'string')
      .map(({ id, title, pointer }) => ({ id, title, pointer: pointer === true }));
  } catch {
    return [];
  }
}

/**
 * The layout to type with on a keyboard, among those of the session, or null to change nothing. A keyboard without its
 * own takes the first one, once another has its own: it would keep the layout of that one. What is also a mouse only
 * counts once it has its own: moving a mouse is no reason to change the layout.
 */
export function layoutFor(keyboard: Keyboard, layouts: KeyboardLayouts, sources: readonly string[]): string | null {
  const own = layouts[keyboard.id];
  if (own && sources.includes(own)) return own;
  return keyboard.pointer || !Object.keys(layouts).length ? null : sources[0] ?? null;
}
