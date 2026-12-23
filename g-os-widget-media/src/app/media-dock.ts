import Clutter from 'gi://Clutter';
import Graphene from 'gi://Graphene';
import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {coverStyle, progressLine} from '../services/media-drawing.ts';
import {mediaDockSizes} from '../services/media-metrics.ts';
import {EMPTY, mediaControls, type MediaState} from '../services/media-view.ts';

/**
 * The player in the Dock: the cover, beside it the track or, under the pointer, its controls. The square format is the
 * cover alone, with one button over it. The template has no `@if`, which would put a box that does not expand around
 * what it shows.
 */
@Component({selector: 'g-os-media-dock', templateUrl: './media-dock.gtpl'})
export class MediaDockComponent {
    readonly state = input<MediaState>(EMPTY);
    /** From 0 to 1; null when the player does not tell. */
    readonly position = input<number | null>(null);
    readonly iconSize = input(48);
    readonly square = input(false);
    /** The angle that puts pictures upright: on a vertical Dock, g-os turns the widget. */
    readonly angle = input(0);
    readonly run = input<(action: string) => void>(() => {});
    private readonly hovered = signal(false);

    readonly refs = {
        root: (root: any) => root.connect('notify::hover', () => this.hovered.set(root.hover)),
        cover: (cover: any) => {
            // Its button and its line have their own places, one over the other.
            cover.layout_manager = new Clutter.FixedLayout();
            cover.pivot_point = new Graphene.Point({x: 0.5, y: 0.5});
            cover.rotation_angle_z = this.angle();
        },
    };

    readonly controls = computed(() => mediaControls(this.state()));
    readonly sizes = computed(() => mediaDockSizes(this.iconSize(), this.square(), this.controls().filter(({visible}) => visible).length));
    readonly play = computed(() => this.controls().find(({action}) => action === 'playPause')!);
    readonly line = computed(() => progressLine(this.position() ?? 0));

    controlsShown(): boolean {
        return this.hovered.get() && this.state().player !== null;
    }

    /** Also while paused: the cover alone would not tell. */
    buttonShown(): boolean {
        return this.square() && this.play().enabled && (this.hovered.get() || !this.state().playing);
    }

    /** Where something of this size is in the middle of the cover. */
    centred(size: number): number {
        return Math.round((this.sizes().cover - size) / 2);
    }

    coverStyle(): string {
        const {cover, radius} = this.sizes();
        return coverStyle(this.state().cover, cover, radius);
    }
}
