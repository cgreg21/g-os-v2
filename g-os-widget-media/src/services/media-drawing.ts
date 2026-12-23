/** What could end the address, or the style, too early. */
const escaped = (uri: string): string => uri.replace(/["'()\\\s]/g, character => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`);

/**
 * A square of the given size, filled with the cover and with round corners: an icon would keep square ones.
 */
export function coverStyle(uri: string, size: number, radius: number): string {
    const picture = uri ? ` background-image: url("${escaped(uri)}"); background-size: cover;` : '';
    return `width: ${size}px; height: ${size}px; border-radius: ${radius}px;${picture}`;
}
