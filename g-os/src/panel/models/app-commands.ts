import { plainLabel, separator, type MenuNode } from './menu-tree.ts';

/** What an entry of the composed menu does. */
export type AppCommand =
  | { readonly kind: 'keys'; readonly accel: string }
  | { readonly kind: 'exported'; readonly group: string; readonly name: string }
  | { readonly kind: 'desktop'; readonly name: string }
  | { readonly kind: 'show'; readonly index: number }
  | { readonly kind: 'new-window' | 'close' | 'quit' | 'minimize' | 'maximize' | 'fullscreen' | 'above' };

export interface AppFacts {
  readonly name: string;
  readonly canOpenWindow: boolean;
  /** Actions of the desktop file. */
  readonly desktopActions: readonly { readonly name: string; readonly label: string }[];
  /** Terminals keep Ctrl+C for themselves: their shortcuts take Shift too. */
  readonly terminal: boolean;
  /** Actions the application exports, without parameter and enabled: `app.quit`, `win.save`. */
  readonly exported: ReadonlySet<string>;
  readonly windows: readonly { readonly title: string; readonly current: boolean }[];
  readonly canMinimize: boolean;
  readonly canMaximize: boolean;
  readonly maximized: boolean;
  readonly fullscreen: boolean;
  readonly above: boolean;
}

/** Names GNOME applications give to the same action. */
const NAMES = {
  newTab: ['new-tab'], open: ['open', 'open-file'], save: ['save'], saveAs: ['save-as'], print: ['print'],
  preferences: ['preferences', 'show-preferences', 'settings'],
  help: ['help', 'show-help', 'help-overlay'], shortcuts: ['shortcuts', 'show-help-overlay', 'show-shortcuts', 'keyboard-shortcuts'],
  about: ['about', 'show-about', 'about-dialog'],
} as const;

/** The menus of an application that gives none: what its launcher, its exported actions and the usual shortcuts allow. */
export function composeMenus(facts: AppFacts): { root: MenuNode; commands: Map<number, AppCommand> } {
  const commands = new Map<number, AppCommand>();
  let last = 0;
  const entry = (label: string, command: AppCommand, properties: Record<string, any> = {}): MenuNode => {
    commands.set(++last, command);
    return { id: last, properties: { label: plainLabel(label), ...properties }, children: [] };
  };
  const exported = (label: string, names: readonly string[]): MenuNode[] => {
    for (const group of ['win', 'app']) {
      const name = names.find((candidate) => facts.exported.has(`${group}.${candidate}`));
      if (name) return [entry(label, { kind: 'exported', group, name })];
    }
    return [];
  };
  const keys = (label: string, accel: string) => entry(label, { kind: 'keys', accel }, { accel });
  const menu = (label: string, ...groups: MenuNode[][]): MenuNode[] => {
    const children: MenuNode[] = [];
    for (const group of groups) {
      if (!group.length) continue;
      if (children.length) children.push(separator(++last));
      children.push(...group);
    }
    return children.length ? [{ id: ++last, properties: { label, 'children-display': 'submenu' }, children }] : [];
  };
  const checked = (on: boolean) => ({ 'toggle-type': 'checkmark', 'toggle-state': on ? 1 : 0 });
  const edit = facts.terminal ? '<Primary><Shift>' : '<Primary>';

  const children = [
    ...menu('Fichier',
      [
        ...(facts.canOpenWindow ? [entry('Nouvelle fenêtre', { kind: 'new-window' })] : []),
        ...exported('Nouvel onglet', NAMES.newTab),
        ...exported('Ouvrir…', NAMES.open),
      ],
      [...exported('Enregistrer', NAMES.save), ...exported('Enregistrer sous…', NAMES.saveAs), ...exported('Imprimer…', NAMES.print)],
      // The launcher often repeats "new window" among its actions.
      facts.desktopActions.filter(({ name }) => !(facts.canOpenWindow && /^new-?window$/i.test(name)))
        .map(({ name, label }) => entry(label, { kind: 'desktop', name })),
      [entry('Fermer la fenêtre', { kind: 'close' }), entry(`Quitter ${facts.name}`, { kind: 'quit' })]),
    ...menu('Édition',
      facts.terminal ? [] : [keys('Annuler', '<Primary>z'), keys('Rétablir', '<Primary><Shift>z')],
      [
        ...(facts.terminal ? [] : [keys('Couper', '<Primary>x')]),
        keys('Copier', `${edit}c`), keys('Coller', `${edit}v`), keys('Tout sélectionner', `${edit}a`),
      ],
      [keys('Rechercher', `${edit}f`)],
      exported('Préférences', NAMES.preferences)),
    ...menu('Affichage',
      [keys('Zoom avant', '<Primary>KP_Add'), keys('Zoom arrière', '<Primary>KP_Subtract'), keys('Taille normale', '<Primary>0')],
      [entry('Plein écran', { kind: 'fullscreen' }, checked(facts.fullscreen))]),
    ...menu('Fenêtre',
      [
        entry('Réduire', { kind: 'minimize' }, { enabled: facts.canMinimize }),
        entry(facts.maximized ? 'Restaurer' : 'Agrandir', { kind: 'maximize' }, { enabled: facts.canMaximize }),
        entry('Toujours au premier plan', { kind: 'above' }, checked(facts.above)),
      ],
      facts.windows.length < 2 ? [] : facts.windows.map(({ title, current }, index) =>
        entry(title || facts.name, { kind: 'show', index }, { 'toggle-type': 'radio', 'toggle-state': current ? 1 : 0 }))),
    ...menu('Aide',
      [...exported('Aide', NAMES.help), ...exported('Raccourcis clavier', NAMES.shortcuts), ...exported(`À propos de ${facts.name}`, NAMES.about)]),
  ];
  return { root: { id: 0, properties: {}, children }, commands };
}
