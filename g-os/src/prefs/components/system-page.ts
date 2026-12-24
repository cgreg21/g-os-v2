import GLib from 'gi://GLib';
import {Component, input} from 'gnome-extension-framework/runtime';
import {MAX_WORKSPACES, type NamedWorkspace} from '../../common/models/workspace-names.ts';
import type {PrefsModel} from '../models/model.ts';
import {confirmSettingsReset} from '../services/settings-reset.ts';
import {SHORTCUTS} from '../../core/models/shortcuts.ts';
import {titleWithShortcut} from '../services/shortcuts.ts';
import {editWorkspace, raiseWorkspace, removeWorkspace, workspacesOf} from '../services/workspaces.ts';
import {chooseIgnoredApps, ignoredApps} from '../services/ignored-apps.ts';

/** The system page: the shortcut sheet, windows, workspaces, notifications and reset. */
@Component({selector: 'g-os-system-page', templateUrl: './system-page.gtpl'})
export class SystemPage {
    readonly m = input.required<PrefsModel>();
    readonly screenHelp = GLib.find_program_in_path('ddcutil')
        ? 'Les touches règlent tous les écrans ensemble, la molette sur l’icône celui où se trouve la souris. « DDC/CI » doit être activé dans le menu de l’écran.'
        : 'Il faut d’abord installer ddcutil, puis redémarrer l’ordinateur : sudo dnf install ddcutil';

    /** The name of a feature, with its shortcut. */
    titled(setting: string): string {
        return titleWithShortcut(SHORTCUTS[setting]!.name, this.m().s[setting]);
    }

    ignored(key: string): string {
        return ignoredApps(this.m(), key);
    }

    chooseIgnored(key: string, effect: string): void {
        chooseIgnoredApps(this.m(), key, effect);
    }

    workspaces(): NamedWorkspace[] {
        return workspacesOf(this.m());
    }

    full(): boolean {
        return this.workspaces().length >= MAX_WORKSPACES;
    }

    editWorkspace(id: number | null): void {
        editWorkspace(this.m(), id);
    }

    raiseWorkspace(id: number): void {
        raiseWorkspace(this.m(), id);
    }

    removeWorkspace(id: number): void {
        removeWorkspace(this.m(), id);
    }

    confirmReset(): void {
        confirmSettingsReset(this.m());
    }
}
