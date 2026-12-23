import {Component, input} from 'gnome-extension-framework/runtime';
import type {CompactControl} from '../../../types/compact-view.js';

/** A round button of a widget in the bar or in the Dock. */
@Component({selector: 'g-os-compact-control', templateUrl: './compact-control.gtpl'})
export class CompactControlView {
    readonly control = input<CompactControl | null>(null);
    readonly size = input(26);
    readonly shown = input(true);
    /** Over a picture, whatever its colours. */
    readonly over = input(false);

    enabled(): boolean {
        return this.control()?.enabled !== false;
    }

    iconSize(): number {
        return Math.round(this.size() * 0.55);
    }

    buttonClass(): string {
        return `g-os-compact-control${this.over() ? ' g-os-compact-over' : this.control()?.primary ? ' g-os-compact-primary' : ''}`;
    }
}
