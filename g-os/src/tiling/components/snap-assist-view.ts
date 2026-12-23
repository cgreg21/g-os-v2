import {Component, computed, input, output, viewChildren} from 'gnome-extension-framework/runtime';
import {registerShellComponent} from 'gnome-extension-framework/ui';
import type {AssistState} from '../models/assist-state.ts';
import type {AssistWindow} from '../services/assist-windows.ts';
import {SnapAssistCard} from './snap-assist-card.ts';

registerShellComponent(SnapAssistCard);

/** Fills a free zone with the windows that can go there. */
@Component({selector: 'g-os-snap-assist', templateUrl: './snap-assist-view.gtpl'})
export class SnapAssistView {
    readonly state = input.required<AssistState<AssistWindow>>();
    readonly width = input(0);
    readonly height = input(0);
    readonly picked = output<AssistWindow>();
    private readonly cards = viewChildren<SnapAssistCard>('card');
    readonly selectedCard = computed(() => this.cards().find(card => card.selected())?.actor());
}
