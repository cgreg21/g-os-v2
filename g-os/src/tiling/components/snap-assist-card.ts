import type St from 'gi://St';
import {Component, computed, input, output, viewChild} from 'gnome-extension-framework/runtime';
import type {AssistWindow} from '../services/assist-windows.ts';

/** A window offered for the free zone: a live picture of it, the icon of its application and its title. */
@Component({selector: 'g-os-snap-assist-card', templateUrl: './snap-assist-card.gtpl'})
export class SnapAssistCard {
    readonly item = input.required<AssistWindow>();
    readonly width = input(200);
    readonly selected = input(false);
    readonly picked = output<void>();
    readonly actor = viewChild.required<St.Button>('actor');
    /** Inside the padding and the border of the card. */
    readonly pictureWidth = computed(() => this.width() - 18);
    readonly pictureHeight = computed(() => Math.round(this.pictureWidth() * 0.6));
    /** The whole window, centred in the picture. */
    readonly scale = computed(() => Math.min(this.pictureWidth() / this.item().width, this.pictureHeight() / this.item().height));
    readonly left = computed(() => Math.round((this.pictureWidth() - this.item().width * this.scale()) / 2));
    readonly top = computed(() => Math.round((this.pictureHeight() - this.item().height * this.scale()) / 2));
}
