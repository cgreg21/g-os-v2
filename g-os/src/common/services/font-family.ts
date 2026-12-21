/**
 * The CSS declaration of a font family chosen in the preferences ("" means the theme font, so no declaration).
 * Quotes and backslashes are dropped: a family name is never a CSS string.
 */
export function fontFamilyCss(family: unknown): string {
  const name = typeof family === 'string' ? family.replace(/["\\]/g, '').trim() : '';
  return name ? `font-family: "${name}";` : '';
}
