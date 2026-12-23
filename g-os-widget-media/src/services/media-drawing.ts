import type {DrawFunction} from 'gnome-extension-framework/runtime';

/** What could end the address, or the style, too early. */
const escaped = (uri: string): string => uri.replace(/["'()\\\s]/g, character => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`);

/**
 * A square of the given size, filled with the cover and with round corners: an icon would keep square ones.
 */
export function coverStyle(uri: string, size: number, radius: number): string {
    const picture = uri ? ` background-image: url("${escaped(uri)}"); background-size: cover;` : '';
    return `width: ${size}px; height: ${size}px; border-radius: ${radius}px;${picture}`;
}

/** The St drawing area: its style has the colour of the line. */
interface StyledArea {
    get_theme_node(): {get_foreground_color(): {red: number; green: number; blue: number; alpha: number}};
}

/** A thin line with round ends, filled up to `fraction`. */
export function progressLine(fraction: number): DrawFunction {
    return (context, width, height, area) => {
        const {red, green, blue, alpha} = (area as StyledArea).get_theme_node().get_foreground_color();
        const radius = height / 2;
        const bar = (end: number, opacity: number): void => {
            context.setSourceRGBA(red / 255, green / 255, blue / 255, opacity * alpha / 255);
            context.arc(radius, radius, radius, Math.PI / 2, Math.PI * 1.5);
            context.arc(Math.max(radius, end - radius), radius, radius, -Math.PI / 2, Math.PI / 2);
            context.closePath();
            context.fill();
        };
        bar(width, 0.3);
        if (fraction > 0)
            bar(width * Math.min(1, fraction), 1);
    };
}
