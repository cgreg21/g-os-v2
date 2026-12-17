import Gdk from 'gi://Gdk?version=4.0';
import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {ConfigurationField} from '../../widget-system/models/instances.ts';
import {stringList} from '../services/host.ts';

/** The row of one configuration field of a widget; it edits `values[field.key]` in place. */
@Component({selector: 'g-os-config-field', templateUrl: './config-field.gtpl'})
export class ConfigField {
    readonly field = input.required<ConfigurationField>();
    readonly values = input.required<Record<string, unknown>>();

    adjustment(): Gtk.Adjustment {
        return new Gtk.Adjustment({lower: this.field().min ?? 0, upper: this.field().max ?? 100, step_increment: this.field().step ?? 1,
            page_increment: 10 * (this.field().step ?? 1)});
    }

    choices(): Gtk.StringList {
        return stringList(this.field().choices ?? []);
    }

    choiceIndex(): number {
        return Math.max(0, (this.field().choices ?? []).indexOf(this.values()[this.field().key] as string));
    }

    choose(index: number): void {
        this.values()[this.field().key] = this.field().choices?.[index];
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

    color(): Gdk.RGBA {
        const rgba = new Gdk.RGBA();
        rgba.parse(String(this.values()[this.field().key]));
        return rgba;
    }

    /** Stored as #rrggbbaa. */
    setColor(color: Gdk.RGBA): void {
        this.values()[this.field().key] = `#${[color.red, color.green, color.blue, color.alpha]
            .map(channel => Math.round(channel * 255).toString(16).padStart(2, '0')).join('')}`;
    }
}
