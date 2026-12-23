import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {installedApps} from '../services/installed-apps.ts';

/** The installed applications, to tick those of a dialog. */
@Component({selector: 'g-os-app-checklist', templateUrl: './app-checklist.gtpl'})
export class AppChecklist {
    /** The ticked applications, kept up to date for the dialog. */
    readonly selected = input.required<Set<string>>();
    readonly query = signal('');
    readonly apps = installedApps();

    toggle(id: string, active: boolean): void {
        if (active)
            this.selected().add(id);
        else
            this.selected().delete(id);
    }
}
