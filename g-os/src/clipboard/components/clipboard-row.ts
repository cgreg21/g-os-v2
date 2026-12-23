import type St from 'gi://St';
import {Component, computed, input, output, viewChild} from 'gnome-extension-framework/runtime';
import {colorOf} from '../../common/models/colors.ts';
import {previewText, thumbnailSize, type ClipboardEntry} from '../models/clipboard-history.ts';

/** A line of the list: its first lines, its colour or its picture, then the buttons that make a reminder of it, keep it, pin it and remove it. */
@Component({selector: 'g-os-clipboard-row', templateUrl: './clipboard-row.gtpl'})
export class ClipboardRow {
    readonly entry = input.required<ClipboardEntry>();
    readonly selected = input(false);
    /** Only a copy can be pinned, or kept among the texts. */
    readonly copied = input(true);
    /** Whether its text says when. */
    readonly dated = input(false);
    readonly picked = output<void>();
    readonly reminded = output<void>();
    readonly pinned = output<void>();
    readonly kept = output<void>();
    readonly removed = output<void>();
    readonly color = computed(() => colorOf(this.entry().text));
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
