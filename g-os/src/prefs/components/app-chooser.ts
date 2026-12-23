import {Component, output, signal} from 'gnome-extension-framework/runtime';
import {installedApps} from '../services/installed-apps.ts';

/** The installed applications, to pick one. */
@Component({selector: 'g-os-app-chooser', templateUrl: './app-chooser.gtpl'})
export class AppChooser {
    readonly pick = output<string>();
    readonly query = signal('');
    readonly apps = installedApps();
}
