const MODIFIERS: Readonly<Record<string, string>> = {
  primary: 'Ctrl', control: 'Ctrl', ctrl: 'Ctrl', ctl: 'Ctrl', shift: 'Maj', shft: 'Maj', alt: 'Alt', mod1: 'Alt', super: 'Super', meta: 'Super',
};
const ORDER = ['Ctrl', 'Alt', 'Maj', 'Super'];
const KEYS: Readonly<Record<string, string>> = {
  period: '.', comma: ',', plus: '+', kp_add: '+', minus: '-', kp_subtract: '-', equal: '=', slash: '/', backslash: '\\', question: '?',
  semicolon: ';', colon: ':', apostrophe: '\'', bracketleft: '[', bracketright: ']', space: 'Espace', return: 'Entrée', kp_enter: 'Entrée',
  escape: 'Échap', delete: 'Suppr', backspace: 'Retour', insert: 'Inser', home: 'Début', end: 'Fin', page_up: 'Pg préc', page_down: 'Pg suiv',
  left: '←', right: '→', up: '↑', down: '↓', tab: 'Tab',
};

/** A GTK shortcut (`<Primary><Shift>s`) the way menus write it: `Ctrl+Maj+S`. Empty when there is no key. */
export function acceleratorLabel(accelerator: string): string {
  const modifiers = new Set<string>();
  const key = accelerator.replace(/<([^>]*)>/g, (_match, name: string) => {
    const modifier = MODIFIERS[name.toLowerCase()];
    if (modifier) modifiers.add(modifier);
    return '';
  }).trim();
  if (!key) return '';
  const name = KEYS[key.toLowerCase()] ?? (key.length === 1 ? key.toUpperCase() : key);
  return [...ORDER.filter((modifier) => modifiers.has(modifier)), name].join('+');
}

/** The shortcut of a DBusMenu entry (`['Control', 'S']`) written as a GTK one. */
export function gtkAccelerator(keys: readonly string[]): string {
  return keys.map((key, index) => (index < keys.length - 1 ? `<${key}>` : key)).join('');
}
