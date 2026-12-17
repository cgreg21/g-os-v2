import GLib from 'gi://GLib';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {formatClock} from 'gnome-extension-framework/runtime';
import {errorMessage} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The formats of the choice row, in the order of its `choices`, then "Personnalisé". */
const PRESETS = ['%H:%M', '%I:%M %p', '%d/%m/%Y %H:%M', '%H:%M:%S'];
const HELP = '%a : jour, %d : jour du mois, %b : mois, %Y : année, ' +
    '%H:%M : heure 24 h, %I:%M %p : heure 12 h, %S : secondes. Exemple : %d/%m/%Y %H:%M';

/** The clock format of the top bar: a preset or a custom GLib format, with a live preview. */
@Component({selector: 'g-os-clock-format', templateUrl: './clock-format.gtpl'})
export class ClockFormat {
    readonly m = input.required<PrefsModel>();
    readonly formatKey = 'panel-clock-format';
    readonly custom = PRESETS.length;
    /** The user chose "Personnalisé" while the saved format is a preset. */
    private readonly customChosen = signal(false);
    /** The custom format being typed, not saved yet. */
    private readonly draft = signal<string | null>(null);
    readonly error = signal('');

    private stored(): string {
        return this.m().s[this.formatKey];
    }

    editable(): boolean {
        return this.m().s['panel-show-clock'] && this.m().writable(this.formatKey);
    }

    selected(): number {
        const index = PRESETS.indexOf(this.stored());
        return this.customChosen.get() || index < 0 ? this.custom : index;
    }

    preview(): string {
        let text = this.error.get();
        if (!text) {
            try {
                text = `Aperçu : ${formatClock(GLib.DateTime.new_now_local(), this.draft.get() ?? this.stored())}`;
            } catch (error) {
                text = errorMessage(error);
            }
        }
        return this.selected() === this.custom ? `${text}\n${HELP}` : text;
    }

    choose(index: number): void {
        this.error.set('');
        this.draft.set(null);
        this.customChosen.set(index === this.custom);
        if (index < this.custom)
            this.save(PRESETS[index]);
    }

    edit(text: string): void {
        this.error.set('');
        this.draft.set(text);
    }

    apply(): void {
        if (this.selected() === this.custom && this.editable() && this.save(this.draft.get() ?? this.stored())) {
            this.customChosen.set(false);
            this.draft.set(null);
        }
    }

    private save(format: string): boolean {
        try {
            formatClock(GLib.DateTime.new_now_local(), format);
            if (!this.m().settings.set_string(this.formatKey, format))
                throw new Error('Impossible d’enregistrer le format de l’horloge.');
            return true;
        } catch (error) {
            this.error.set(errorMessage(error));
            return false;
        }
    }
}
