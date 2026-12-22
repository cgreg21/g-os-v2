import type Gio from 'gi://Gio';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import {categoryOf, presentCategories} from '../../widget-system/models/categories.ts';
import type {PrefsModel} from '../models/model.ts';
import type {Target} from '../models/widget-manager-model.ts';
import {addWidget, catalogDescription, catalogIcon, previewFile} from '../services/widget-manager.ts';
import {uninstallWidget} from '../services/widget-import.ts';

/** The widgets that can be added to a surface, by category. The dialog around it (catalog-dialog.ts) imports packages. */
@Component({selector: 'g-os-widget-catalog', templateUrl: './widget-catalog.gtpl'})
export class WidgetCatalog {
    readonly m = input.required<PrefsModel>();
    readonly target = input.required<Target>();
    /** The screen that receives the widgets, `*` for the Dock. */
    readonly monitor = input.required<string>();
    readonly notify = input.required<(message: string) => void>();
    readonly previewFile = previewFile;
    readonly description = catalogDescription;
    readonly icon = catalogIcon;

    groups(): {title: string; entries: CatalogEntry[]}[] {
        const entries = this.m().widgets.all().filter(entry => entry.manifest.targets.includes(this.target()));
        return presentCategories(entries.map(entry => categoryOf(entry.manifest.category)))
            .map(title => ({title, entries: entries.filter(entry => categoryOf(entry.manifest.category) === title)}));
    }

    canAdd(): boolean {
        this.m().s['widget-monitors'];
        const monitors = this.m().widgets.monitors();
        return this.m().writable('widget-instances') && monitors.length > 0
            && (this.target() === 'dock' || monitors.some(monitor => monitor.id === this.monitor()));
    }

    add(entry: CatalogEntry): void {
        const added = addWidget(this.m().widgets, entry, this.target(), this.monitor());
        this.notify()(added ? `Widget ajouté : ${entry.manifest.name}` : 'Pas de zone libre sur cet écran');
    }

    uninstall(entry: CatalogEntry): void {
        uninstallWidget(this.m().window, this.m().widgets, entry, this.notify());
    }
}
