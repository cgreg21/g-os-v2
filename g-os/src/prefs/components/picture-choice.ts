import type Gtk from 'gi://Gtk';
import {Component, input, output, viewChild} from 'gnome-extension-framework/runtime';
import {createPictureCard, type PicturedChoice} from '../services/picture-card.ts';

/** A row that shows a picture of each choice, side by side: the faces of a clock. */
@Component({selector: 'g-os-picture-choice', templateUrl: './picture-choice.gtpl'})
export class PictureChoice {
    readonly title = input('');
    readonly subtitle = input('');
    readonly choices = input.required<readonly PicturedChoice[]>();
    readonly selected = input(0);
    /** Whether the user can add choices, in a folder. */
    readonly extensible = input(false);
    readonly pick = output<number>();
    readonly openFolder = output<void>();
    private readonly pictures = viewChild.required<Gtk.FlowBox>('pictures');

    onViewInit(): void {
        const box = this.pictures();
        // The box of an `@for` would be one single child of the flow box.
        for (const choice of this.choices()) box.append(createPictureCard(choice));
        const chosen = box.get_child_at_index(this.selected());
        if (chosen) box.select_child(chosen);
    }
}
