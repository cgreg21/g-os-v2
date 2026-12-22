import Gtk from 'gi://Gtk';
import {Component, computed, model, signal, viewChild} from 'gnome-extension-framework/runtime';
import {fontFamilies, fontSample, inFamily} from '../services/font-families.ts';
import {matchingNames} from '../services/picker-search.ts';

/** A drop-down of the installed font families, each with a sample drawn in that font; its button shows the chosen one. */
@Component({selector: 'g-os-font-picker', templateUrl: './font-picker.gtpl'})
export class FontPicker {
    /** The chosen family; empty for the font of the theme. */
    readonly family = model('');
    readonly search = signal('');
    /** The families are listed at the first opening only: a page has several pickers. */
    private readonly families = signal<readonly string[]>([]);
    readonly shown = computed(() => matchingNames(this.families(), this.search()));
    /** Highlighted while the list is open, so that each opening scrolls to it. */
    readonly isOpen = signal(false);
    readonly index = computed(() => this.isOpen() ? this.shown().indexOf(this.family()) : -1);
    readonly buttonText = computed(() => inFamily(this.family(), this.family() || 'Police du thème'));
    readonly sample = fontSample;
    private readonly popover = viewChild.required<Gtk.Popover>('popover');

    onViewInit(): void {
        // Beside the button, the popover can slide up or down to stay whole on a small screen; below it, it cannot.
        this.popover().set_position(Gtk.PositionType.LEFT);
    }

    open(): void {
        this.families.set(fontFamilies(this.popover()));
        this.search.set('');
        this.isOpen.set(true);
    }

    choose(index: number): void {
        this.family.set(this.shown()[index]!);
        this.popover().popdown();
    }
}
