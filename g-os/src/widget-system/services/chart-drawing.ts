import { clamp } from 'gnome-extension-framework/runtime';
import type St from 'gi://St';
import type {DrawFunction} from 'gnome-extension-framework/runtime';

/** Opacity of the desktop grid lines, relative to the theme's foreground color. */
const GRID_OPACITY = 0.5;

/** The charts have the color of the text: a card may have the accent color. Outside the stage (a Dock being rebuilt), there is no theme. */
function foreground(area: unknown): readonly [number, number, number, number] {
    const chart = area as St.DrawingArea;
    if (!chart.get_stage())
        return [0, 0, 0, 0];
    const color = chart.get_theme_node().get_foreground_color();
    return [color.red / 255, color.green / 255, color.blue / 255, color.alpha / 255];
}

/** The same drawing on an area `zoom` times larger: the thickness of its lines grows with it. */
export function zoomed(draw: DrawFunction, zoom: number): DrawFunction {
    return zoom === 1 ? draw : (context, width, height, area) => {
        context.save();
        (context as unknown as {scale(x: number, y: number): void}).scale(zoom, zoom);
        draw(context, width / zoom, height / zoom, area);
        context.restore();
    };
}

/** A ring filled from the top, clockwise, up to a value from 0 to 100. */
export function drawRing(value: number): DrawFunction {
    return (context, width, height, area) => {
        const [red, green, blue, alpha] = foreground(area);
        const line = Math.max(4, Math.min(width, height) * 0.065);
        const radius = Math.max(1, (Math.min(width, height) - line) / 2);
        const start = -Math.PI / 2;
        context.setLineWidth(line);
        context.setSourceRGBA(red, green, blue, 0.20 * alpha);
        context.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        context.stroke();
        if (value > 0) {
            context.setSourceRGBA(red, green, blue, 0.95 * alpha);
            context.arc(width / 2, height / 2, radius, start, start + Math.PI * 2 * value / 100);
            context.stroke();
        }
    };
}

/** A thin line with round ends, 3 px high at the bottom of its area, filled from the start up to a share from 0 to 1. */
export function drawProgress(share: number): DrawFunction {
    return (context, width, height, area) => {
        const [red, green, blue, alpha] = foreground(area);
        const radius = 1.5;
        const middle = height - radius;
        const bar = (end: number, opacity: number): void => {
            context.setSourceRGBA(red, green, blue, opacity * alpha);
            context.arc(radius, middle, radius, Math.PI / 2, Math.PI * 1.5);
            context.arc(Math.max(radius, end - radius), middle, radius, -Math.PI / 2, Math.PI / 2);
            context.closePath();
            context.fill();
        };
        bar(width, 0.3);
        if (share > 0) bar(width * Math.min(1, share), 1);
    };
}

/** A filled line through values from 0 to 100, spread over the whole width. */
export function drawSparkline(values: readonly number[]): DrawFunction {
    return (context, width, height, area) => {
        if (values.length === 0 || width <= 0 || height <= 0)
            return;
        const [red, green, blue, alpha] = foreground(area);
        const points = values.map((value, index) => [
            values.length === 1 ? 0 : index * width / (values.length - 1),
            height - clamp(value, 0, 100) / 100 * (height - 4) - 2,
        ] as const);
        const first = points[0]!;
        context.moveTo(first[0], height);
        for (const [x, y] of points) context.lineTo(x, y);
        if (values.length === 1) context.lineTo(width, first[1]);
        context.lineTo(values.length === 1 ? width : points.at(-1)![0], height);
        context.setSourceRGBA(red, green, blue, 0.2 * alpha);
        context.closePath();
        context.fill();
        context.moveTo(first[0], first[1]);
        for (const [x, y] of points.slice(1)) context.lineTo(x, y);
        if (values.length === 1) context.lineTo(width, first[1]);
        context.setSourceRGBA(red, green, blue, 0.95 * alpha);
        context.setLineWidth(2);
        context.stroke();
    };
}

/** The desktop grid in the theme's foreground color, with its two centre lines in red when asked for. */
export function drawGrid(cell: number, centres: boolean): DrawFunction {
    return (context, width, height, area) => {
        const color = (area as St.DrawingArea).get_theme_node().get_foreground_color();
        context.setSourceRGBA(color.red / 255, color.green / 255, color.blue / 255, (color.alpha / 255) * GRID_OPACITY);
        context.setLineWidth(1);
        for (let column = 0; column <= width; column += cell) {
            context.moveTo(column + 0.5, 0);
            context.lineTo(column + 0.5, height);
        }
        for (let row = 0; row <= height; row += cell) {
            context.moveTo(0, row + 0.5);
            context.lineTo(width, row + 0.5);
        }
        context.stroke();
        if (!centres)
            return;
        context.setSourceRGBA(1, 0, 0, 1);
        context.setLineWidth(2);
        const centreX = Math.round(width / 2) + 0.5;
        const centreY = Math.round(height / 2) + 0.5;
        context.moveTo(centreX, 0);
        context.lineTo(centreX, height);
        context.moveTo(0, centreY);
        context.lineTo(width, centreY);
        context.stroke();
    };
}

const WINDOW_OPACITY = 0.55;

/** A small screen with its windows, given in shares of it. */
export function drawWindows(windows: readonly {readonly x: number; readonly y: number; readonly width: number; readonly height: number}[]): DrawFunction {
    return (context, width, height, area) => {
        const [red, green, blue, alpha] = foreground(area);
        const box = (x: number, y: number, w: number, h: number, radius: number): void => {
            const r = Math.min(radius, w / 2, h / 2);
            context.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
            context.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
            context.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
            context.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
            context.closePath();
        };
        context.setSourceRGBA(red, green, blue, 0.18 * alpha);
        box(0, 0, width, height, 5);
        context.fill();
        const [inner, outer] = [2, 4];
        for (const {x, y, width: w, height: h} of windows) {
            context.setSourceRGBA(red, green, blue, WINDOW_OPACITY * alpha);
            box(inner + x * (width - outer), inner + y * (height - outer), Math.max(3, w * (width - outer) - 1), Math.max(3, h * (height - outer) - 1), 2.5);
            context.fill();
        }
    };
}
