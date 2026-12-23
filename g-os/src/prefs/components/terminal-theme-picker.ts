import Gtk from 'gi://Gtk';
import {Component, computed, model, viewChild} from 'gnome-extension-framework/runtime';
import {TERMINAL_THEMES, terminalTheme} from '../../common/models/terminal-themes.ts';
import {drawTerminalTheme} from '../services/terminal-preview.ts';

/** A drop-down of the terminal themes, each with a sample of its colours; its button shows the chosen one. */
@Component({selector: 'g-os-terminal-theme-picker', templateUrl: './terminal-theme-picker.gtpl'})
export class TerminalThemePicker {
    /** The id of the chosen theme. */
    readonly theme = model('');
    readonly themes = TERMINAL_THEMES;
    readonly current = computed(() => terminalTheme(this.theme()));
    readonly preview = drawTerminalTheme;
    private readonly popover = viewChild.required<Gtk.Popover>('popover');

    onViewInit(): void {
        // Beside the button, the popover can slide up or down to stay whole on a small screen; below it, it cannot.
        this.popover().set_position(Gtk.PositionType.LEFT);
    }

    choose(index: number): void {
        this.theme.set(this.themes[index]!.id);
        this.popover().popdown();
    }
}
