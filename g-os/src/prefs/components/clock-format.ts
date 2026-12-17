import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {CLOCK_PRESETS, clockFormatPreview, saveClockFormat} from '../services/clock-format.ts';

/** The clock format of the top bar: a preset or a custom GLib format, with a live preview. */
@Component({selector: 'g-os-clock-format', templateUrl: './clock-format.gtpl'})
export class ClockFormat {
    readonly m = input.required<PrefsModel>();
    readonly formatKey = 'panel-clock-format';
    readonly custom = CLOCK_PRESETS.length;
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
        const index = CLOCK_PRESETS.indexOf(this.stored());
        return this.customChosen.get() || index < 0 ? this.custom : index;
    }

    preview(): string {
        return clockFormatPreview(this.draft.get() ?? this.stored(), this.error.get(), this.selected() === this.custom);
    }

    choose(index: number): void {
        this.error.set('');
        this.draft.set(null);
        this.customChosen.set(index === this.custom);
        if (index < this.custom)
            this.save(CLOCK_PRESETS[index]);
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
        const error = saveClockFormat(this.m(), this.formatKey, format);
        this.error.set(error ?? '');
        return error === null;
    }
}
