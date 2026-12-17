import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {foreground} from '../services/chart-colors.ts';

/** Circular progress from 0 to 100 % with its percentage in the middle. */
@Component({selector: 'g-os-progress-ring', templateUrl: './progress-ring.gtpl'})
export class ProgressRing {
    readonly size = input(104);
    readonly value = signal(0);
    area: St.DrawingArea | null = null;
    label: St.Label | null = null;
    readonly refs = {
        area: (area: St.DrawingArea) => { this.area = area; area.connect('repaint', () => this.draw(area)); },
        label: (label: St.Label) => { this.label = label; },
    };

    round(value: number): number {
        return Math.round(value);
    }

    setValue(next: number): void {
        this.value.set(Math.max(0, Math.min(100, Number(next) || 0)));
        this.area?.queue_repaint();
    }

    private draw(area: St.DrawingArea): void {
        const value = this.value.get();
        const context = area.get_context();
        const [width, height] = area.get_surface_size();
        const [red, green, blue, alpha] = foreground(area, [0.48, 0.55, 0.64]);
        const radius = Math.max(1, Math.min(width, height) * 0.38);
        const start = -Math.PI / 2;
        context.setLineWidth(Math.max(5, Math.min(width, height) * 0.1));
        context.setSourceRGBA(red, green, blue, 0.20 * alpha);
        context.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
        context.stroke();
        if (value > 0) {
            context.setSourceRGBA(red, green, blue, 0.95 * alpha);
            context.arc(width / 2, height / 2, radius, start, start + Math.PI * 2 * value / 100);
            context.stroke();
        }
        context.$dispose();
    }
}
