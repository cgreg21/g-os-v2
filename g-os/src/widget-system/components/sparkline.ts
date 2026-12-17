import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {foreground} from '../services/chart-colors.ts';

/** Line chart of the last 32 values (0 to 100), drawn in the theme foreground color. */
@Component({selector: 'g-os-sparkline', templateUrl: './sparkline.gtpl'})
export class Sparkline {
    readonly width = input(192);
    readonly height = input(48);
    private values: number[] = [];
    area: St.DrawingArea | null = null;
    readonly refs = {area: (area: St.DrawingArea) => { this.area = area; area.connect('repaint', () => this.draw(area)); }};

    setValues(samples: number[]): void {
        this.values = samples.slice(-32);
        this.area?.queue_repaint();
    }

    private draw(area: St.DrawingArea): void {
        const values = this.values;
        const context = area.get_context();
        const [surfaceWidth, surfaceHeight] = area.get_surface_size();
        const [red, green, blue, alpha] = foreground(area, [0.30, 0.60, 0.43]);
        if (values.length > 0 && surfaceWidth > 0 && surfaceHeight > 0) {
            const points = values.map((value, index) => [
                values.length === 1 ? 0 : index * surfaceWidth / (values.length - 1),
                surfaceHeight - Math.max(0, Math.min(100, value)) / 100 * (surfaceHeight - 4) - 2,
            ] as const);
            const first = points[0]!;
            context.moveTo(first[0], surfaceHeight);
            for (const [x, y] of points) context.lineTo(x, y);
            if (values.length === 1) context.lineTo(surfaceWidth, first[1]);
            context.lineTo(values.length === 1 ? surfaceWidth : points.at(-1)![0], surfaceHeight);
            context.setSourceRGBA(red, green, blue, 0.14 * alpha);
            context.closePath();
            context.fill();
            context.moveTo(first[0], first[1]);
            for (const [x, y] of points.slice(1)) context.lineTo(x, y);
            if (values.length === 1) context.lineTo(surfaceWidth, first[1]);
            context.setSourceRGBA(red, green, blue, 0.95 * alpha);
            context.setLineWidth(2.5);
            context.stroke();
        }
        context.$dispose();
    }
}
