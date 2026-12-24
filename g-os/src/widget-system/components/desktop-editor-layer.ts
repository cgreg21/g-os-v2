import type Clutter from 'gi://Clutter';
import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {ZONE_SIZE, resizeZones, type Handle, type Point, type Rect} from '../models/desktop-geometry.ts';

type Press<T extends unknown[] = []> = (...args: [...T, Clutter.Event]) => boolean;

/**
 * The editing layer over a desktop widget, drawn in the style of macOS: a thin outline, resize zones on its edges and
 * corners that light up under the pointer, a small anchor point and a round "−" button in its top-left corner.
 */
@Component({selector: 'g-os-desktop-editor-layer', templateUrl: './desktop-editor-layer.gtpl'})
export class DesktopEditorLayer {
    readonly onResize = input.required<Press<[Handle]>>();
    readonly onAnchor = input.required<Press>();
    readonly onClose = input.required<() => void>();
    /** Where the widget is on the stage. */
    readonly rect = signal<Rect>({x: 0, y: 0, width: 0, height: 0});
    /** The anchor point, in the widget. */
    readonly anchor = signal<Point>({x: 0, y: 0});
    /** Whether the widget is over another one, and would be stacked with it. */
    readonly stacking = signal(false);
    readonly zones = computed(() => resizeZones(this.rect().width, this.rect().height));
    readonly anchorSize = 10;
    readonly closeSize = 22;
    /** Inside the corner: clear of the resize zones and of the anchor point, and on screen whatever edge the widget is at. */
    readonly closeOffset = ZONE_SIZE;

    centred(position: number): number {
        return Math.round(position - this.anchorSize / 2);
    }
}
