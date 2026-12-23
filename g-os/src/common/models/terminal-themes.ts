/** The colours of the drop-down terminal. */
export interface TerminalTheme {
  /** What the setting stores. */
  readonly id: string;
  readonly name: string;
  /** Background and text; empty for those of the GTK theme. */
  readonly background: string;
  readonly foreground: string;
  /** The eight normal colours, then the bright ones. */
  readonly palette: readonly string[];
}

const theme = (id: string, name: string, background: string, foreground: string, normal: string, bright: string): TerminalTheme =>
  ({ id, name, background, foreground, palette: `${normal} ${bright}`.split(' ') });

/** The first one, the default, follows the GTK theme, with the GNOME palette. */
export const TERMINAL_THEMES: readonly TerminalTheme[] = [
  theme('system', 'Système', '', '',
    '#241f31 #c01c28 #2ec27e #f5c211 #1e78e4 #9841bb #0ab9dc #c0bfbc',
    '#5e5c64 #ed333b #57e389 #f8e45c #51a1ff #c061cb #4fd2fd #f6f5f4'),
  theme('rouge-encre', 'Rouge Encre', '#121214', '#efebe3',
    '#25262b #d6121f #5fa58a #e0a526 #6f8fb3 #b5708f #6fa3a8 #cbc4b5',
    '#73757d #ff6b6b #7fc2a8 #f0c052 #8fb0d6 #d692b0 #8fc4c9 #efebe3'),
  theme('dracula', 'Dracula', '#282a36', '#f8f8f2',
    '#21222c #ff5555 #50fa7b #f1fa8c #bd93f9 #ff79c6 #8be9fd #f8f8f2',
    '#6272a4 #ff6e6e #69ff94 #ffffa5 #d6acff #ff92df #a4ffff #ffffff'),
  theme('nord', 'Nord', '#2e3440', '#d8dee9',
    '#3b4252 #bf616a #a3be8c #ebcb8b #81a1c1 #b48ead #88c0d0 #e5e9f0',
    '#4c566a #bf616a #a3be8c #ebcb8b #81a1c1 #b48ead #8fbcbb #eceff4'),
  theme('tokyo-night', 'Tokyo Night', '#1a1b26', '#c0caf5',
    '#414868 #f7768e #9ece6a #e0af68 #7aa2f7 #bb9af7 #7dcfff #a9b1d6',
    '#414868 #f7768e #9ece6a #e0af68 #7aa2f7 #bb9af7 #7dcfff #c0caf5'),
  theme('catppuccin-mocha', 'Catppuccin Mocha', '#1e1e2e', '#cdd6f4',
    '#45475a #f38ba8 #a6e3a1 #f9e2af #89b4fa #f5c2e7 #94e2d5 #bac2de',
    '#585b70 #f38ba8 #a6e3a1 #f9e2af #89b4fa #f5c2e7 #94e2d5 #a6adc8'),
  theme('rose-pine', 'Rosé Pine', '#191724', '#e0def4',
    '#26233a #eb6f92 #9ccfd8 #f6c177 #31748f #c4a7e7 #ebbcba #e0def4',
    '#6e6a86 #eb6f92 #9ccfd8 #f6c177 #31748f #c4a7e7 #ebbcba #e0def4'),
  theme('kanagawa', 'Kanagawa', '#1f1f28', '#dcd7ba',
    '#090618 #c34043 #76946a #c0a36e #7e9cd8 #957fb8 #6a9589 #dcd7ba',
    '#727169 #e82424 #98bb6c #e6c384 #7fb4ca #938aa9 #7aa89f #c8c093'),
  theme('one-dark', 'One Dark', '#1e2127', '#abb2bf',
    '#000000 #e06c75 #98c379 #d19a66 #61afef #c678dd #56b6c2 #abb2bf',
    '#5c6370 #e06c75 #98c379 #d19a66 #61afef #c678dd #56b6c2 #fffefe'),
  theme('gruvbox-dark', 'Gruvbox sombre', '#282828', '#ebdbb2',
    '#282828 #cc241d #98971a #d79921 #458588 #b16286 #689d6a #a89984',
    '#928374 #fb4934 #b8bb26 #fabd2f #83a598 #d3869b #8ec07c #ebdbb2'),
  theme('everforest', 'Everforest', '#2d353b', '#d3c6aa',
    '#4b565c #e67e80 #a7c080 #dbbc7f #7fbbb3 #d699b6 #83c092 #d3c6aa',
    '#5c6a72 #f85552 #8da101 #dfa000 #3a94c5 #df69ba #35a77c #dfddc8'),
  theme('solarized-dark', 'Solarized sombre', '#002b36', '#839496',
    '#073642 #dc322f #859900 #cf9a6b #268bd2 #d33682 #2aa198 #eee8d5',
    '#657b83 #d87979 #88cf76 #657b83 #2699ff #d33682 #43b8c3 #fdf6e3'),
  theme('solarized-light', 'Solarized clair', '#fdf6e3', '#657b83',
    '#073642 #dc322f #859900 #b58900 #268bd2 #d33682 #2aa198 #eee8d5',
    '#002b36 #cb4b16 #586e75 #657b83 #839496 #6c71c4 #93a1a1 #fdf6e3'),
  theme('gruvbox-light', 'Gruvbox clair', '#fbf1c7', '#3c3836',
    '#fbf1c7 #cc241d #98971a #d79921 #458588 #b16286 #689d6a #7c6f64',
    '#928374 #9d0006 #79740e #b57614 #076678 #8f3f71 #427b58 #3c3836'),
  theme('catppuccin-latte', 'Catppuccin Latte', '#eff1f5', '#4c4f69',
    '#5c5f77 #d20f39 #40a02b #df8e1d #1e66f5 #ea76cb #179299 #acb0be',
    '#6c6f85 #d20f39 #40a02b #df8e1d #1e66f5 #ea76cb #179299 #bcc0cc'),
];

/** The theme of a stored id; the first one when it is unknown. */
export function terminalTheme(id: string): TerminalTheme {
  return TERMINAL_THEMES.find(theme => theme.id === id) ?? TERMINAL_THEMES[0]!;
}
