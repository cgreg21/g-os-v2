import Gio from 'gi://Gio';
import Graphene from 'gi://Graphene';
import type Clutter from 'gi://Clutter';
import {Component, computed, input} from 'gnome-extension-framework/runtime';
import type {CompactControl} from '../../../types/compact-view.js';

/** A round button of a widget in the bar or in the Dock. */
@Component({selector: 'g-os-compact-control', templateUrl: './compact-control.gtpl'})
export class CompactControlView {
    readonly control = input<CompactControl | null>(null);
    readonly size = input(26);
    readonly shown = input(true);
    /** Over a picture, whatever its colours. */
    readonly over = input(false);
    /** Puts the button upright: g-os turns a large widget with a vertical Dock. */
    readonly angle = input(0);
    readonly gicon = computed(() => (this.control()?.gicon as Gio.Icon | undefined) ?? Gio.ThemedIcon.new(this.control()?.icon || 'image-missing-symbolic'));
    /** See CompactBase. */
    readonly zoom = input(1);
    readonly refs = {
        root: (root: Clutter.Actor) => {
            root.pivot_point = new Graphene.Point({x: 0.5, y: 0.5});
            root.rotation_angle_z = this.angle();
        },
    };

    enabled(): boolean {
        return this.control()?.enabled !== false;
    }

    iconSize(): number {
        return Math.round(this.size() * (this.control()?.gicon ? 0.86 : 0.55)) * this.zoom();
    }

    buttonClass(): string {
        return `g-os-compact-control${this.over() ? ' g-os-compact-over' : this.control()?.primary ? ' g-os-compact-primary' : ''}`;
    }
}
