import type GLib from 'gi://GLib';
import type St from 'gi://St';
import {Component, input, output, viewChild} from 'gnome-extension-framework/runtime';
import {previewText, thumbnailSize, type ClipboardEntry} from '../models/clipboard-history.ts';

/** A copy of the history: its first lines or its picture, then the buttons that pin it and remove it. */
@Component({selector: 'g-os-clipboard-row', templateUrl: './clipboard-row.gtpl'})
export class ClipboardRow {
    readonly entry = input.required<ClipboardEntry>();
    readonly selected = input(false);
    readonly picked = output<void>();
    readonly pinned = output<void>();
    readonly removed = output<void>();
    readonly preview = previewText;
    readonly actor = viewChild.required<St.BoxLayout>('actor');

    pictureSize(): {width: number; height: number} {
        const {width, height} = this.entry().image!;
        return thumbnailSize(width, height);
    }

    details(): string {
        const {width, height} = this.entry().image!;
        return `Image ${width} × ${height}`;
    }
}
