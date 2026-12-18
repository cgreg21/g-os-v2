const MARKER = /(["'])gef:(runtime|ui)\1/g;

/** Whether a widget module imports the framework by a marker (`gef:runtime`, `gef:ui`). */
export function usesFrameworkMarkers(source: string): boolean {
  return /(["'])gef:(runtime|ui)\1/.test(source);
}

/** Replaces each marker by the URI of the framework copy g-os ships: `uriOf('runtime')` is that copy's URI. */
export function resolveFrameworkMarkers(source: string, uriOf: (name: 'runtime' | 'ui') => string): string {
  return source.replace(MARKER, (_match, quote: string, name: 'runtime' | 'ui') => `${quote}${uriOf(name)}${quote}`);
}
