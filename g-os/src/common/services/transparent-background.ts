import type St from 'gi://St';

export function isTransparentBackground(node: St.ThemeNode, noGradient: St.GradientType): boolean {
    if (node.get_background_image())
        return false;
    const [gradient, start, end] = node.get_background_gradient();
    return gradient === noGradient
        ? node.get_background_color().alpha === 0
        : start.alpha === 0 && end.alpha === 0;
}
