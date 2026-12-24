import {Component, input} from 'gnome-extension-framework/runtime';
import type {ConfigurationField} from '../../widget-system/models/instances.ts';
import {hasEffect, type FormGroup, type FormItem} from '../models/widget-form.ts';

/** A group of the configuration of a widget. Fields without effect are hidden, the options of a switch are folded under it. */
@Component({selector: 'g-os-form-group', templateUrl: './form-group.gtpl'})
export class FormGroupView {
    readonly group = input.required<FormGroup>();
    /** Every field of the widget: a field may depend on one of another group. */
    readonly fields = input.required<readonly ConfigurationField[]>();
    readonly values = input.required<Record<string, unknown>>();
    /** The folder of the widget. */
    readonly folder = input('');

    shown(): FormItem[] {
        return this.group().items.filter(item => item.field ? this.applies(item.field) : this.optionsOf(item).length > 0);
    }

    /** The options of a switch stay in place while it is off: they are folded. */
    optionsOf(item: FormItem): readonly ConfigurationField[] {
        return item.field ? item.options : item.options.filter(option => this.applies(option));
    }

    isOn(item: FormItem): boolean {
        return !item.field || Boolean(this.values()[item.key]);
    }

    turn(item: FormItem, on: boolean): void {
        if (item.field) this.values()[item.key] = on;
    }

    private applies(field: ConfigurationField): boolean {
        return hasEffect(this.fields(), this.values(), field);
    }
}
