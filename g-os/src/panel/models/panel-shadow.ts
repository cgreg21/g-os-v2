/** The soft shadow under the bar, lighter than the Dock's since the bar is thinner. */
const BAR_SHADOW = '0 4px 16px rgba(0, 0, 0, 0.32)';
/** The shadow of the texts of the bar: the same as the desktop icon names. */
const TEXT_SHADOW = '0 1px 3px rgba(0, 0, 0, 0.75)';

/** `panel-shadow`: the shadow under the bar. Off, it also removes the one of the theme. */
export function panelShadowStyle(enabled: boolean): string {
  return `box-shadow: ${enabled ? BAR_SHADOW : 'none'};`;
}

/** `panel-text-shadow`: the shadow of the texts. Inline, since the theme's label rules win over a stylesheet. */
export function panelTextShadowStyle(enabled: boolean): string {
  return `text-shadow: ${enabled ? TEXT_SHADOW : 'none'};`;
}

/**
 * The inline style of a label of the bar with the current text shadow. The one written for the other state of the
 * setting is replaced; a label that brings its own text shadow (a widget) keeps it.
 */
export function withPanelTextShadow(style: string, enabled: boolean): string {
  let own = style;
  for (const state of [true, false]) own = own.replace(panelTextShadowStyle(state), '');
  own = own.trim();
  return own.includes('text-shadow') ? own : `${own} ${panelTextShadowStyle(enabled)}`.trim();
}

/** `panel-font`: the family of the texts of the bar; empty, the one of the theme. */
export function panelFontStyle(family: string): string {
  const name = family.replace(/["\\;{}\n]/g, '').trim();
  return name ? `font-family: "${name}";` : '';
}
