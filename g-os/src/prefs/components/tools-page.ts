import type Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Component, input} from 'gnome-extension-framework/runtime';
import {ruleText} from '../../common/models/app-rules.ts';
import {HANDY_APP} from '../../common/models/handy-window.ts';
import type {Snippet} from '../../common/models/snippets.ts';
import type {Device} from '../../companion/models/protocol.ts';
import {SHORTCUTS} from '../../core/models/shortcuts.ts';
import type {PrefsModel} from '../models/model.ts';
import {addRule, editRule, removeRule, rulesOf} from '../services/app-rules.ts';
import {chooseApp} from '../services/choose-app.ts';
import {installedApp, type InstalledApp} from '../services/installed-apps.ts';
import {titleWithShortcut} from '../services/shortcuts.ts';
import {companionDevices, pairDevice, removeDevice} from '../services/companion-devices.ts';
import {editSnippet, removeSnippet, snippetsOf} from '../services/snippets.ts';
import {workspacesOf} from '../services/workspaces.ts';

interface RuleRow {
    readonly app: string;
    readonly name: string;
    readonly icon: Gio.Icon;
    readonly text: string;
}

/** The tools page: the terminal, the clipboard, the window kept at hand, what can be taken from the screen, the rules of the applications, and the concentration mode. */
@Component({selector: 'g-os-tools-page', templateUrl: './tools-page.gtpl'})
export class ToolsPage {
    readonly m = input.required<PrefsModel>();
    readonly textHelp = GLib.find_program_in_path('tesseract')
        ? 'Encadrez une zone : son texte est lu sur cet ordinateur, puis copié.'
        : 'Il faut d’abord installer Tesseract : sudo dnf install tesseract tesseract-langpack-fra';

    /** The name of a feature, with its shortcut. */
    titled(setting: string): string {
        return titleWithShortcut(SHORTCUTS[setting]!.name, this.m().s[setting]);
    }

    snippets(): Snippet[] {
        return snippetsOf(this.m());
    }

    firstLine({text}: Snippet): string {
        return text.trim().split('\n')[0]!.slice(0, 120);
    }

    edit(index: number | null): void {
        editSnippet(this.m(), index);
    }

    remove(index: number): void {
        removeSnippet(this.m(), index);
    }

    devices(): Device[] {
        return companionDevices(this.m());
    }

    pairDevice(): void {
        pairDevice(this.m());
    }

    removeDevice(id: string): void {
        removeDevice(this.m(), id);
    }

    handy(): InstalledApp | null {
        const app: string = this.m().s[HANDY_APP];
        return app ? installedApp(app) : null;
    }

    chooseHandy(): void {
        chooseApp(this.m(), 'Quelle application garder sous la main ?', app => {
            this.m().s[HANDY_APP] = app;
        });
    }

    clearHandy(): void {
        this.m().s[HANDY_APP] = '';
    }

    rules(): RuleRow[] {
        return rulesOf(this.m()).map(rule => {
            const {name, icon} = installedApp(rule.app);
            return {app: rule.app, name, icon, text: ruleText(rule, workspacesOf(this.m()))};
        });
    }

    addRule(): void {
        addRule(this.m());
    }

    editRule(app: string): void {
        editRule(this.m(), app);
    }

    removeRule(app: string): void {
        removeRule(this.m(), app);
    }
}
