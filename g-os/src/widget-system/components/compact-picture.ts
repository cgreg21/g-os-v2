import type Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Graphene from 'gi://Graphene';
import Pango from 'gi://Pango';
import type St from 'gi://St';
import {Component, computed, input, type DrawFunction, coverStyle} from 'gnome-extension-framework/runtime';
import type {CompactPicture} from '../../../types/compact-view.js';
import {drawRing, zoomed} from '../services/chart-drawing.ts';
import {glyphSize, pictureBox, pictureTextSize, textSize, type PicturePlace} from '../models/compact-view.ts';

/** The picture of a widget in the bar or in the Dock: a cover, a ring, a page or an icon. */
@Component({selector: 'g-os-compact-picture', templateUrl: './compact-picture.gtpl'})
export class CompactPictureView {
    readonly picture = input<CompactPicture>({});
    readonly size = input(40);
    readonly radius = input(8);
    readonly place = input<PicturePlace>('large');
    /** Puts the picture upright: g-os turns a large widget with a vertical Dock. */
    readonly angle = input(0);
    /** See CompactBase. */
    readonly zoom = input(1);

    readonly refs = {
        root: (root: Clutter.Actor) => {
            root.pivot_point = new Graphene.Point({x: 0.5, y: 0.5});
            root.rotation_angle_z = this.angle();
        },
        text: (label: St.Label) => {
            label.clutter_text.set_line_alignment(Pango.Alignment.CENTER);
            label.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        },
    };

    readonly ring = computed(() => zoomed(drawRing(this.picture().ring ?? 0), this.zoom()));

    readonly drawing = computed(() => zoomed(this.picture().draw as DrawFunction, this.zoom()));

    isRing(): boolean {
        return this.picture().ring !== undefined;
    }

    /** Away from the corners of the card, which the square format fills. */
    ringSize(): number {
        return this.size() - (this.place() === 'square' ? 8 : 0);
    }

    hasCaption(): boolean {
        return Boolean(this.picture().caption);
    }

    /** The bar shows the text beside the picture. */
    text(): string {
        return this.place() === 'line' ? '' : this.picture().text ?? '';
    }

    hasIcon(): boolean {
        const {icon, gicon, cover, draw} = this.picture();
        return Boolean(icon || gicon) && !cover && !draw && !(this.isRing() && this.text());
    }

    /** In full colour when it is asked for and the theme has it, else symbolic. */
    readonly gicon = computed(() => {
        const {icon = '', gicon, colored} = this.picture();
        return gicon ?? Gio.ThemedIcon.new_from_names(colored ? [icon.replace(/-symbolic$/, ''), icon] : [icon]);
    });

    iconStyle(): string {
        return this.picture().colored ? '-st-icon-style: regular;' : '';
    }

    glyph(): number {
        return glyphSize(this.size(), this.place(), {ring: this.isRing(), text: this.text() !== '', colored: Boolean(this.picture().colored)}) * this.zoom();
    }

    pictureClass(): string {
        const {cover, alert, colored, draw} = this.picture();
        const framed = cover !== undefined || this.place() === 'large' && !this.isRing() && !colored && !draw;
        return `g-os-compact-picture${framed ? ' g-os-compact-framed' : ''}${alert ? ' g-os-compact-alert' : ''}`;
    }

    pictureStyle(): string {
        const style = coverStyle(this.picture().cover ?? '', this.size(), this.radius());
        return this.place() === 'line' ? style : `${style} ${pictureBox(this.size(), this.radius())}`;
    }

    captionStyle(): string {
        return this.fontStyle(Math.max(8, Math.round(this.size() * 0.2)));
    }

    textStyle(): string {
        return this.fontStyle(pictureTextSize(this.text(), this.ringSize(), this.isRing() ? 'ring' : this.hasIcon() ? 'icon' : 'plain'));
    }

    /** The bar has a text size of its own. */
    private fontStyle(pixels: number): string {
        return this.place() === 'line' ? `font-size: ${pixels}px;` : textSize(pixels);
    }
}
