import type Gio from 'gi://Gio';
import {Component, computed, input, output, viewChildren} from 'gnome-extension-framework/runtime';
import {registerShellComponent} from 'gnome-extension-framework/ui';
import type {NamedWorkspace} from '../../common/models/workspace-names.ts';
import type {LayoutsState} from '../models/layouts-state.ts';
import type {WindowLayout} from '../models/window-layouts.ts';
import {LayoutCard} from './layout-card.ts';

registerShellComponent(LayoutCard);

/** The saved layouts, and the field that saves the windows as they are. */
@Component({selector: 'g-os-layouts-view', templateUrl: './layouts-view.gtpl'})
export class LayoutsView {
    readonly state = input.required<LayoutsState>();
    readonly named = input<readonly NamedWorkspace[]>([]);
    readonly width = input(0);
    /** The name given to the current windows when none is typed; empty when there is no window to save. */
    readonly suggestion = input('');
    readonly iconOf = input.required<(app: string) => Gio.Icon>();
    readonly picked = output<WindowLayout>();
    readonly saved = output<void>();
    private readonly cards = viewChildren<LayoutCard>('card');
    readonly selectedCard = computed(() => this.cards().find(card => card.selected())?.actor());

    hint(): string {
        if (this.state().layouts.get().length === 0)
            return this.suggestion() ? 'Entrée : enregistrer' : 'Ouvrez d’abord une fenêtre.';
        return '1 à 9 ou Entrée : ouvrir  ·  E : espace  ·  A : avec ces écrans  ·  D : au démarrage  ·  Suppr : supprimer  ·  Tab : nommer';
    }
}
