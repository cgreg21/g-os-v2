interface DockBackgroundOptions {
    radius: number;
    style: number;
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

export function dockBackgroundHasColor(style: number, color: ThemeColor): boolean {
    return style === 1 || style === 2 || style === 0 && color.alpha > 0;
}

export function dockBackgroundStyle(options: DockBackgroundOptions, color: ThemeColor): string {
    let background = '';
    if (options.style === 1 || options.style === 2 || options.blur && options.style === 0) {
        const opacity = options.style === 1 ? 0.58 : options.style === 2 ? 0.94 : color.alpha / 255;
        background = ` background-color: rgba(${color.red}, ${color.green}, ${color.blue}, ${options.blur ? Math.min(opacity, 0.72) : opacity});`;
    } else if (options.style === 3) {
        background = ' background-color: transparent;';
    }
    return `padding: 0; margin: 0; border-radius: ${options.radius}px;${background}` +
        `${options.showBorder ? '' : ' border: none;'}` +
        `${options.showShadow ? '' : ' -st-shadow: none; box-shadow: none;'}`;
}
