import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import {widgetConfiguration, widgetFields, widgetMinimumSize, type ConfigurationField,
    type WidgetInstance} from '../../widget-system/models/instances.ts';
import {reactiveValues} from '../models/reactive-values.ts';
import {formGroups, type FormGroup} from '../models/widget-form.ts';
import {stringList} from '../services/host.ts';
import {instanceChanges} from '../models/instance-changes.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';

type PositionKey = 'column' | 'row' | 'columns' | 'rows';
const POSITION_GROUPS: {title: string; description: string; fields: [PositionKey, string][]}[] = [
    {title: 'Taille', description: 'En cases de la grille.', fields: [['columns', 'Largeur'], ['rows', 'Hauteur']]},
    {title: 'Position', description: 'Plus simple à la souris : activez « Modifier la disposition » dans le menu du bureau.',
        fields: [['column', 'Colonne'], ['row', 'Ligne']]},
];

/** The form of one instance, in tabs: its content, its appearance, and its placement (screen, size, position, lock). */
@Component({selector: 'g-os-instance-editor', templateUrl: './instance-editor.gtpl'})
export class InstanceEditor {
    readonly model = input.required<WidgetManagerModel>();
    readonly target = input.required<Target>();
    readonly monitors = input.required<Monitor[]>();
    readonly instance = input.required<WidgetInstance>();
    /** The widget as it is on the present area of its screen. */
    private placed!: WidgetInstance;
    screen = 0;
    numbers: Record<string, number> = {};
    locked = false;
    foreground = false;
    config: Record<string, unknown> = {};
    /** The fields of the widget, and those g-os adds to every widget. */
    fields: readonly ConfigurationField[] = [];
    /** The folder of the widget, for the pictures of its choices. */
    folder = '';
    content: FormGroup[] = [];
    appearance: FormGroup[] = [];

    onInit(): void {
        const instance = this.placed = this.model().placed(this.instance());
        this.screen = Math.max(0, this.monitors().findIndex(monitor => monitor.id === instance.monitor));
        this.numbers = {column: instance.column, row: instance.row, columns: instance.columns, rows: instance.rows, dockSize: instance.dockSize};
        this.locked = instance.locked;
        this.foreground = instance.foreground;
        const entry = this.model().entry(instance.widget);
        const manifest = entry?.manifest;
        this.folder = entry?.directory ?? '';
        this.fields = widgetFields(manifest, this.target());
        this.content = formGroups(this.fields, 'content');
        this.appearance = formGroups(this.fields, 'appearance');
        this.config = reactiveValues(widgetConfiguration(manifest?.configuration ?? [], instance.config));
    }

    round(value: number): number {
        return Math.round(value);
    }

    screens(): Gtk.StringList {
        return stringList(this.monitors().map(monitor => monitor.name));
    }

    positions() {
        const minimum = widgetMinimumSize({...this.instance(), columns: 1, rows: 1}, this.model().entry(this.instance().widget)?.manifest.minimum, this.model().grid());
        return POSITION_GROUPS.map(group => ({...group, fields: group.fields.map(([key, title]) => {
            const size = key === 'columns' || key === 'rows';
            return {key, title, adjustment: new Gtk.Adjustment({lower: size ? minimum[key] : 0, upper: size ? 40 : 1024,
                step_increment: 1, page_increment: 10})};
        })}));
    }

    changes(): Partial<WidgetInstance> {
        return instanceChanges(this.target(), this.monitors(), this.screen, this.placed, this.numbers, {locked: this.locked, foreground: this.foreground, config: this.config});
    }
}

