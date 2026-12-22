import type Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, computed, inject, input, output, signal, viewChild} from 'gnome-extension-framework/runtime';
import {matchingNames} from '../services/picker-search.ts';
import {PREFS_MODEL} from '../services/prefs-token.ts';
import {namedIcon} from '../services/theme-icons.ts';

/** A drop-down of icon names, shown as a searchable grid of icons. */
@Component({selector: 'g-os-icon-picker', templateUrl: './icon-picker.gtpl'})
export class IconPicker {
    readonly names = input.required<readonly string[]>();
    /** The chosen name; empty when the icon is none of them. */
    readonly value = input('');
    /** The icon of the button, which may be an image file. */
    readonly icon = input.required<Gio.Icon>();
    readonly pick = output<string>();
    readonly search = signal('');
    readonly isOpen = signal(false);
    /** The names are listed once the grid opens: a page has several pickers of thousands of names. */
    readonly shown = computed(() => this.isOpen() ? matchingNames(this.names(), this.search()) : []);
    readonly index = computed(() => this.shown().indexOf(this.value()));
    readonly tooltip = computed(() => this.value() ? `Choisir une icône (${this.value()})` : 'Choisir une icône');
    private readonly prefs = inject(PREFS_MODEL);
    private readonly button = viewChild.required<Gtk.MenuButton>('button');
    private readonly popover = viewChild.required<Gtk.Popover>('popover');

    onViewInit(): void {
        this.popover().set_position(Gtk.PositionType.LEFT);
        this.button().update_property([Gtk.AccessibleProperty.LABEL], ['Choisir une icône']);
    }

    iconOf(name: string): Gio.Icon {
        return namedIcon(this.prefs.path, name);
    }

    open(): void {
        this.search.set('');
        this.isOpen.set(true);
    }

    choose(index: number): void {
        this.pick.emit(this.shown()[index]!);
        this.popover().popdown();
    }
}
