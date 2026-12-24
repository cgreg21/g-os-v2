import type St from 'gi://St';
import {Component, computed, effect, input} from 'gnome-extension-framework/runtime';
import type {CompactControl} from '../../../types/compact-view.js';
import {compactSizes} from '../models/compact-view.ts';
import {CompactBase} from './compact-base.ts';
import {createScrollingLabel} from './scrolling-label.ts';

const FILL = 0;
const CENTER = 2;

/** The large format of the Dock: the pictures, beside them the texts or, under the pointer, the controls. */
@Component({selector: 'g-os-compact-large', templateUrl: './compact-large.gtpl'})
export class CompactLarge extends CompactBase {
    readonly iconSize = input(48);
    /** The length of the tile, in icons. */
    readonly length = input(2.5);
    readonly angle = input(0);
    readonly title = createScrollingLabel();
    readonly detail = createScrollingLabel();
    readonly refs = {root: (root: St.Widget) => root.connect('notify::hover', () => this.hovered.set(root.hover))};
    readonly sizes = computed(() => compactSizes(this.iconSize(), false, this.length(), this.controls().length));

    onInit(): void {
        effect(() => this.title.setText(this.view.get().title ?? ''));
        effect(() => this.detail.setText(this.view.get().detail ?? ''));
    }

    controls(): readonly CompactControl[] {
        return this.view.get().controls ?? [];
    }

    controlsShown(): boolean {
        return (this.hovered.get() || !this.hasTexts()) && this.controls().length > 0;
    }

    /** Alone in the tile, they are as large as pictures. */
    controlSize(): number {
        const {picture, control} = this.sizes();
        return this.hasTexts() ? control : picture;
    }

    picturesClass(): string {
        return this.pictures().length > 1 ? 'g-os-compact-pictures' : '';
    }

    /** Without a picture, the texts are in the middle. */
    textAlign(): number {
        return this.pictures().length ? FILL : CENTER;
    }

    titleStyle(): string {
        const {title, alone} = this.sizes();
        return `font-size: ${(this.pictures().length ? title : alone) * this.zoom.get()}px;`;
    }

    detailStyle(): string {
        return `font-size: ${this.sizes().detail * this.zoom.get()}px;`;
    }
}
