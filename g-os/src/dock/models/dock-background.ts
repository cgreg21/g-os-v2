/** `dock-background-mode`: the Dock follows the theme, has no background, or uses the chosen colour. */
export const DOCK_BACKGROUND_THEME = 0;
export const DOCK_BACKGROUND_TRANSPARENT = 1;
export const DOCK_BACKGROUND_CUSTOM = 2;

interface DockBackgroundOptions {
    radius: number;
    mode: number;
    showBorder: boolean;
    showShadow: boolean;
    blur?: boolean;
}

interface ThemeColor {
    red: number;
    green: number;
    blue: number;
    alpha: number;
}

/** Only the transparent mode has no background, so only it cannot be blurred. */
export function dockBackgroundHasColor(mode: number, color: ThemeColor): boolean {
    return mode !== DOCK_BACKGROUND_TRANSPARENT && color.alpha > 0;
}

/** The notification count of a Dock icon: filled with the GNOME accent colour, as libadwaita draws its badges. */
export function dockBadgeStyle(accent: {red: number; green: number; blue: number}): string {
    return `background-color: rgb(${accent.red}, ${accent.green}, ${accent.blue});`;
}

/** The hairline edge and the soft shadow of the Dock, the same for every theme, as on macOS. */
const EDGE = 'rgba(255, 255, 255, 0.14)';
const SHADOW = '0 10px 30px rgba(0, 0, 0, 0.32)';

export function dockBackgroundStyle(options: DockBackgroundOptions, color: ThemeColor): string {
    let background = '';
    if (options.mode === DOCK_BACKGROUND_TRANSPARENT) {
        background = ' background-color: transparent;';
    } else if (dockBackgroundHasColor(options.mode, color)) {
        const opacity = color.alpha / 255;
        background = ` background-color: rgba(${color.red}, ${color.green}, ${color.blue}, ${options.blur ? Math.min(opacity, 0.72) : opacity});`;
    }
    return `padding: 0; margin: 0; border-radius: ${options.radius}px;${background}` +
        `${options.showBorder ? ` border: 1px solid ${EDGE};` : ' border: none;'}` +
        `${options.showShadow ? ` box-shadow: ${SHADOW};` : ' -st-shadow: none; box-shadow: none;'}`;
}
