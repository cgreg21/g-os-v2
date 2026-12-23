import type GLib from 'gi://GLib';
import {Component, computed, input, output, viewChildren} from 'gnome-extension-framework/runtime';
import {registerShellComponent} from 'gnome-extension-framework/ui';
import type {ClipboardEntry, ClipboardHistory} from '../models/clipboard-history.ts';
import {ClipboardRow} from './clipboard-row.ts';

export const CLIPBOARD_WIDTH = 480;
export const CLIPBOARD_HEIGHT = 520;

registerShellComponent(ClipboardRow);

/** The list of the copies: the search, the entries and what the keys do. */
@Component({selector: 'g-os-clipboard-panel', templateUrl: './clipboard-panel.gtpl'})
export class ClipboardPanel {
    readonly history = input.required<ClipboardHistory>();
    readonly picked = output<ClipboardEntry>();
    readonly width = CLIPBOARD_WIDTH;
    readonly height = CLIPBOARD_HEIGHT;
    private readonly rows = viewChildren<ClipboardRow>('row');
    readonly selectedRow = computed(() => this.rows().find(row => row.selected())?.actor());
}
