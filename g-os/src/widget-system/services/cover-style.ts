/** What could end the address, or the style, too early. */
const escaped = (uri: string): string => uri.replace(/["'()\\\s]/g, (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`);

/** A square of the given size, with round corners and filled with the cover, if there is one: an icon would keep square corners. */
export function coverStyle(uri: string, size: number, radius: number): string {
  const picture = uri ? ` background-image: url("${escaped(uri)}"); background-size: cover;` : '';
  return `width: ${size}px; height: ${size}px; border-radius: ${radius}px;${picture}`;
}
