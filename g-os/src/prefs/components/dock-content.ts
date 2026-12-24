import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {filesExtensionHelp} from '../services/files-extension.ts';

/** The Dock, « Contenu »: applications, shortcuts and locations. */
@Component({selector: 'g-os-dock-content', templateUrl: './dock-content.gtpl'})
export class DockContent {
    readonly m = input.required<PrefsModel>();
    readonly progressHelp = filesExtensionHelp('Sous l’icône de Fichiers.');
}
