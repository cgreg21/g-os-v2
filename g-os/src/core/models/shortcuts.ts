/** A shortcut of g-os: its name, and the setting that turns its feature on, if it can be off. */
interface OwnShortcut {
  readonly name: string;
  readonly feature?: string;
}

/** The shortcuts of g-os, by the setting that holds them. */
export const SHORTCUTS: Readonly<Record<string, OwnShortcut>> = {
  'shortcuts-help': { name: 'Aide-mémoire des raccourcis', feature: 'shortcuts-help-enabled' },
  'drop-terminal': { name: 'Terminal déroulant', feature: 'drop-terminal-enabled' },
  'clipboard-history': { name: 'Historique du presse-papiers', feature: 'clipboard-enabled' },
  'spotlight-search': { name: 'Recherche rapide', feature: 'enable-spotlight' },
  'tiling-left': { name: 'Fenêtre à gauche', feature: 'tiling-enabled' },
  'tiling-right': { name: 'Fenêtre à droite', feature: 'tiling-enabled' },
  'tiling-up': { name: 'Fenêtre en haut', feature: 'tiling-enabled' },
  'tiling-down': { name: 'Fenêtre en bas', feature: 'tiling-enabled' },
  'tiling-layouts': { name: 'Dispositions de fenêtres', feature: 'tiling-enabled' },
  'handy-window': { name: 'Fenêtre sous la main' },
  'shelf': { name: 'Étagère', feature: 'shelf-enabled' },
  'mini-window': { name: 'Mini-fenêtre' },
  'concentration-toggle': { name: 'Mode concentration' },
  'reminders-new': { name: 'Rappels' },
  'color-picker': { name: 'Copier une couleur de l’écran' },
  'screen-text': { name: 'Copier un texte de l’écran' },
};
