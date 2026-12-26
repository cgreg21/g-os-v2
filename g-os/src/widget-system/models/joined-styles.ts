/** One stylesheet, and the URI of the folder its own files are in. */
export interface WidgetStyles { readonly text: string; readonly folder: string }

/**
 * The styles of several widgets as one stylesheet. The Shell finds the style of everything on the screen again for each
 * stylesheet it loads: twenty widgets froze it for a second. The files that a stylesheet names keep their full address.
 */
export function joinedStyles(all: readonly WidgetStyles[]): string {
  return all.map(({ text, folder }) =>
    text.replace(/url\(\s*(['"]?)(?![a-z][a-z0-9+.-]*:|\/)([^'")]+)\1\s*\)/gi, (_all, _quote, path: string) => `url("${folder}/${path.trim()}")`)).join('\n');
}
