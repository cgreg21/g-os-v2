import type St from 'gi://St';

type Color = {red: number; green: number; blue: number; alpha: number};

export function foreground(area: St.DrawingArea, fallback: [number, number, number]): [number, number, number, number] {
    const color = (area.get_theme_node?.() as any)?.get_foreground_color?.() as Color | undefined;
    return color ? [color.red / 255, color.green / 255, color.blue / 255, color.alpha / 255] : [...fallback, 1];
}
