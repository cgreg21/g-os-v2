import type St from 'gi://St';
import {Component, computed, input} from 'gnome-extension-framework/runtime';
import type {CompactPicture} from '../../../types/compact-view.js';
import {compactSizes} from '../models/compact-view.ts';
import {CompactBase} from './compact-base.ts';

/** The square format of the Dock: the picture, and one button over it. */
@Component({selector: 'g-os-compact-square', templateUrl: './compact-square.gtpl'})
export class CompactSquare extends CompactBase {
    readonly iconSize = input(48);
    readonly refs = {root: (root: St.Widget) => root.connect('notify::hover', () => this.hovered.set(root.hover))};
    readonly sizes = computed(() => compactSizes(this.iconSize(), true, 1, 0));

    picture(): CompactPicture {
        return this.pictures()[0] ?? {};
    }

    controlShown(): boolean {
        return this.hovered.get() || Boolean(this.view.get().showControl);
    }
}
