/** The content of the shortcut sheet. Plain data, so it can be tested with Node. */

export interface Shortcut {
  readonly name: string;
  /** The keys to press together, as they are shown. */
  readonly keys: readonly string[];
}

export interface ShortcutGroup {
  readonly title: string;
  readonly shortcuts: readonly Shortcut[];
}

/** A name and the shortcuts bound to it, as the settings write them. */
export interface NamedAccelerators {
  readonly name: string;
  readonly accelerators: readonly string[];
}

const MODIFIERS: Readonly<Record<string, string>> = {
  super: 'Super', control: 'Ctrl', ctrl: 'Ctrl', primary: 'Ctrl', alt: 'Alt', shift: 'Maj',
};
const ORDER = ['Super', 'Ctrl', 'Alt', 'Maj'];
const KEYS: Readonly<Record<string, string>> = {
  left: '←', right: '→', up: '↑', down: '↓', space: 'Espace', return: 'Entrée', escape: 'Échap', tab: 'Tab',
  above_tab: 'Sous Échap', print: 'Impr. écran', delete: 'Suppr', backspace: 'Retour arrière', insert: 'Inser',
  home: 'Début', end: 'Fin', page_up: 'Page préc.', page_down: 'Page suiv.',
  comma: ',', period: '.', slash: '/', minus: '-', plus: '+', equal: '=', grave: '`', semicolon: ';',
};

/** The keys of a shortcut; null for none, and for the special keys of a keyboard, which need no reminder. */
export function keysOf(accelerator: string): string[] | null {
  const key = accelerator.replace(/<[^>]*>/g, '');
  const modifiers = [...accelerator.matchAll(/<([^>]*)>/g)].map(([, name]) => MODIFIERS[name!.toLowerCase()] ?? name!);
  if (!key || /^XF86/i.test(key)) return null;
  const sorted = [...new Set(modifiers)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return [...sorted, KEYS[key.toLowerCase()] ?? (key.length === 1 ? key.toUpperCase() : key)];
}

const WM = 'org.gnome.desktop.wm.keybindings';
const SHELL = 'org.gnome.shell.keybindings';
const MEDIA = 'org.gnome.settings-daemon.plugins.media-keys';

/** What is worth remembering among the shortcuts of GNOME: [schema, key, name]. */
const GNOME: readonly { readonly title: string; readonly keys: readonly (readonly [string, string, string])[] }[] = [
  { title: 'Fenêtres', keys: [
    [WM, 'switch-applications', 'Changer d’application'],
    [WM, 'switch-windows', 'Changer de fenêtre'],
    [WM, 'switch-group', 'Fenêtres de l’application'],
    [WM, 'close', 'Fermer'],
    [WM, 'minimize', 'Réduire'],
    [WM, 'toggle-maximized', 'Agrandir ou restaurer'],
    [WM, 'maximize', 'Agrandir'],
    [WM, 'unmaximize', 'Restaurer'],
    [WM, 'toggle-fullscreen', 'Plein écran'],
    [WM, 'show-desktop', 'Afficher le bureau'],
    [WM, 'begin-move', 'Déplacer au clavier'],
    [WM, 'begin-resize', 'Redimensionner au clavier'],
    [WM, 'activate-window-menu', 'Menu de la fenêtre'],
  ] },
  { title: 'Espaces de travail', keys: [
    [SHELL, 'toggle-application-view', 'Toutes les applications'],
    [WM, 'switch-to-workspace-left', 'Espace de gauche'],
    [WM, 'switch-to-workspace-right', 'Espace de droite'],
    [WM, 'switch-to-workspace-up', 'Espace du dessus'],
    [WM, 'switch-to-workspace-down', 'Espace du dessous'],
    [WM, 'move-to-workspace-left', 'Fenêtre vers l’espace de gauche'],
    [WM, 'move-to-workspace-right', 'Fenêtre vers l’espace de droite'],
  ] },
  { title: 'Système', keys: [
    [MEDIA, 'screensaver', 'Verrouiller la session'],
    [MEDIA, 'logout', 'Se déconnecter'],
    [WM, 'panel-run-dialog', 'Lancer une commande'],
    [WM, 'switch-input-source', 'Changer de clavier'],
    [SHELL, 'toggle-quick-settings', 'Réglages rapides'],
    [SHELL, 'toggle-message-tray', 'Notifications'],
    [SHELL, 'focus-active-notification', 'Aller à la notification'],
  ] },
  { title: 'Captures d’écran', keys: [
    [SHELL, 'show-screenshot-ui', 'Choisir quoi capturer'],
    [SHELL, 'screenshot', 'Tout l’écran'],
    [SHELL, 'screenshot-window', 'La fenêtre'],
    [SHELL, 'show-screen-recording-ui', 'Filmer l’écran'],
  ] },
  { title: 'Applications', keys: [
    [MEDIA, 'home', 'Fichiers'],
    [MEDIA, 'www', 'Navigateur web'],
    [MEDIA, 'email', 'Courriel'],
    [MEDIA, 'terminal', 'Terminal'],
    [MEDIA, 'control-center', 'Paramètres'],
    [MEDIA, 'help', 'Aide'],
  ] },
];

/**
 * The shortcuts in use, by group. One that g-os takes over is not shown a second time under the name GNOME gives it.
 * `read` returns the value of a setting of GNOME, empty when it does not exist.
 */
export function shortcutGroups(own: readonly NamedAccelerators[], custom: readonly NamedAccelerators[],
  read: (schema: string, key: string) => readonly string[]): ShortcutGroup[] {
  const taken = new Set<string>();
  const list = (title: string, entries: readonly NamedAccelerators[]): ShortcutGroup => ({
    title,
    shortcuts: entries.flatMap(({ name, accelerators }) => {
      const keys = accelerators.map(keysOf).find((found) => found !== null && !taken.has(found.join()));
      if (!keys) return [];
      taken.add(keys.join());
      return [{ name, keys }];
    }),
  });
  return [
    list('G-Os', own),
    list('Personnels', custom),
    ...GNOME.map(({ title, keys }) => list(title, keys.map(([schema, key, name]) => ({ name, accelerators: read(schema, key) })))),
  ].filter(({ shortcuts }) => shortcuts.length > 0);
}

/** The groups shared between columns of about the same height, without cutting any of them. */
export function inColumns(groups: readonly ShortcutGroup[], count: number): ShortcutGroup[][] {
  const columns = Array.from({ length: Math.max(1, Math.min(count, groups.length)) }, () => ({ height: 0, groups: [] as ShortcutGroup[] }));
  // The title and the space around a group count for two lines.
  for (const group of [...groups].sort((a, b) => b.shortcuts.length - a.shortcuts.length)) {
    const shortest = columns.reduce((best, column) => column.height < best.height ? column : best);
    shortest.groups.push(group);
    shortest.height += group.shortcuts.length + 2;
  }
  const order = (group: ShortcutGroup | undefined) => group ? groups.indexOf(group) : groups.length;
  return columns.map((column) => column.groups.sort((a, b) => order(a) - order(b))).sort((a, b) => order(a[0]) - order(b[0]));
}
