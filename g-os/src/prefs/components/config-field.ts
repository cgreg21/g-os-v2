import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {ConfigurationField} from '../../widget-system/models/instances.ts';
import {choicePicture, type PicturedChoice} from '../services/picture-card.ts';
import {openCollection} from '../services/collection-folder.ts';
import {stringList} from '../services/host.ts';

/** The row of one configuration field of a widget; it edits `values[field.key]` in place. */
@Component({selector: 'g-os-config-field', templateUrl: './config-field.gtpl'})
export class ConfigField {
    readonly field = input.required<ConfigurationField>();
    readonly values = input.required<Record<string, unknown>>();
    /** The folder of the widget, that has the pictures of its choices. */
    readonly folder = input('');

    adjustment(): Gtk.Adjustment {
        return new Gtk.Adjustment({lower: this.field().min ?? 0, upper: this.field().max ?? 100, step_increment: this.field().step ?? 1,
            page_increment: 10 * (this.field().step ?? 1)});
    }

    choices(): Gtk.StringList {
        return stringList(this.field().labels ?? this.field().choices ?? []);
    }

    pictured(): PicturedChoice[] {
        const {choices = [], labels = choices, pictures = []} = this.field();
        return choices.map((_, index) => ({label: labels[index]!, picture: choicePicture(this.folder(), pictures[index])}));
    }

    /** Shows where the user adds choices. */
    openFolder(): void {
        openCollection(this.field().collection!);
    }

    choiceIndex(): number {
        return Math.max(0, (this.field().choices ?? []).indexOf(this.values()[this.field().key] as string));
    }

    choose(index: number): void {
        this.values()[this.field().key] = this.field().choices?.[index];
    }

    /** An entry has no place for a subtitle: it goes beside the title. */
    entryTitle(): string {
        return [this.field().title, this.field().subtitle].filter(Boolean).join(' — ');
    }

    asBoolean(value: unknown): boolean {
        return Boolean(value);
    }

    asNumber(value: unknown): number {
        return Number(value);
    }

    asText(value: unknown): string {
        return String(value ?? '');
    }
}
