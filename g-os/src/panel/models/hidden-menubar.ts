export const HIDDEN_MENUBAR_THEME = 'g-os-global-menu';

/**
 * A GTK 3 style that folds the menu bars of the windows without removing them: their entries can still be read and
 * run. GTK stops the negative margins at a height of zero, whatever the size of the text.
 */
export const hiddenMenubarStyle = (imported?: string | null): string => `${imported ? `@import url("${imported}");\n` : ''}\
menubar, menubar > menuitem { min-height: 0; min-width: 0; padding: 0; border-width: 0; box-shadow: none; opacity: 0; }
menubar { margin: 0 0 -100px; }
menubar > menuitem { margin: -20px 0; }
`;
