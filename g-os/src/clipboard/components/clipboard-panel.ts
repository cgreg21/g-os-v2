import {Component, computed, input, output, viewChildren} from 'gnome-extension-framework/runtime';
import {registerShellComponent} from 'gnome-extension-framework/ui';
import {TABS, type ClipboardEntry, type ClipboardHistory, type ClipboardTab} from '../models/clipboard-history.ts';
import {ClipboardRow} from './clipboard-row.ts';

export const CLIPBOARD_WIDTH = 480;
export const CLIPBOARD_HEIGHT = 520;

registerShellComponent(ClipboardRow);

const EMPTY: Readonly<Record<ClipboardTab, string>> = {
    copies: 'Vos prochaines copies apparaîtront ici.',
    texts: 'Écrivez-les dans les préférences, ou gardez une copie avec Ctrl+G.',
    colors: 'La pipette à couleurs les ajoutera ici.',
};

/** What the keys do in one tab only. */
const TAB_KEYS: Readonly<Record<ClipboardTab, string>> = {
    copies: '\nCtrl+P : épingler  ·  Ctrl+G : garder parmi les textes  ·  Ctrl+R : rappel',
    texts: '\nCtrl+R : rappel',
    colors: '',
};

/** The list of the copies, the texts and the colours: the tabs, the search, the entries and what the keys do. */
@Component({selector: 'g-os-clipboard-panel', templateUrl: './clipboard-panel.gtpl'})
export class ClipboardPanel {
    readonly history = input.required<ClipboardHistory>();
    readonly picked = output<ClipboardEntry>();
    readonly reminded = output<ClipboardEntry>();
    readonly width = CLIPBOARD_WIDTH;
    readonly height = CLIPBOARD_HEIGHT;
    readonly tabs = TABS;
    private readonly rows = viewChildren<ClipboardRow>('row');
    readonly selectedRow = computed(() => this.rows().find(row => row.selected())?.actor());

    emptyHint(): string {
        return EMPTY[this.history().tab()];
    }

    keysHint(): string {
        return `Entrée : choisir  ·  Tab : onglet suivant  ·  Suppr : retirer${TAB_KEYS[this.history().tab()]}`;
    }
}
