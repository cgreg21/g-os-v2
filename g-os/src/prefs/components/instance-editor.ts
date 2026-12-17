import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import {WIDGET_APPEARANCE_FIELDS, widgetConfiguration, widgetMinimumSize, type ConfigurationField,
    type WidgetInstance} from '../../widget-system/models/instances.ts';
import {stringList} from '../services/host.ts';
import {instanceChanges} from '../services/instance-dialog.ts';
import type {PrefsModel} from '../models/model.ts';
import type {Monitor, Target, WidgetManagerModel} from '../models/widget-manager-model.ts';

type PositionKey = 'column' | 'row' | 'columns' | 'rows';
const POSITION_FIELDS: [PositionKey, string, number][] = [
    ['column', 'Colonne', 0], ['row', 'Ligne', 0], ['columns', 'Largeur (cases)', 1], ['rows', 'Hauteur (cases)', 1],
];

/** The form of one instance: screen, position and size (or Dock format), lock, foreground and configuration. */
@Component({selector: 'g-os-instance-editor', templateUrl: './instance-editor.gtpl'})
export class InstanceEditor {
    readonly model = input.required<WidgetManagerModel>();
    readonly target = input.required<Target>();
    readonly monitors = input.required<Monitor[]>();
    readonly instance = input.required<WidgetInstance>();
    screen = 0;
    numbers: Record<string, number> = {};
    locked = false;
    foreground = false;
    config: Record<string, unknown> = {};

    onInit(): void {
        const instance = this.instance();
        this.screen = Math.max(0, this.monitors().findIndex(monitor => monitor.id === instance.monitor));
        this.numbers = {column: instance.column, row: instance.row, columns: instance.columns, rows: instance.rows, dockSize: instance.dockSize};
        this.locked = instance.locked;
        this.foreground = instance.foreground;
        this.config = {...widgetConfiguration(this.declared(), instance.config)};
    }

    private declared(): readonly ConfigurationField[] {
        return (this.model().entry(this.instance().widget)?.manifest.configuration ?? []) as readonly ConfigurationField[];
    }

    round(value: number): number {
        return Math.round(value);
    }

    screens(): Gtk.StringList {
        return stringList(this.monitors().map(monitor => monitor.name));
    }

    positions() {
        const minimum = widgetMinimumSize({...this.instance(), columns: 1, rows: 1}, this.model().entry(this.instance().widget)?.manifest.minimum, this.model().grid());
        return POSITION_FIELDS.map(([key, title, lowest]) => {
            const size = key === 'columns' || key === 'rows';
            return {key, title, adjustment: new Gtk.Adjustment({lower: size ? minimum[key] : lowest, upper: size ? 40 : 1024,
                step_increment: 1, page_increment: 10})};
        });
    }

    sections() {
        return [{title: 'Configuration du widget', fields: this.declared()}, {title: 'Apparence', fields: WIDGET_APPEARANCE_FIELDS}];
    }

    changes(): Partial<WidgetInstance> {
        return instanceChanges(this.target(), this.monitors(), this.screen, this.instance(), this.numbers, {locked: this.locked, foreground: this.foreground, config: this.config});
    }
}

