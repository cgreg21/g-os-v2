import GLib from 'gi://GLib';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {Snippet} from '../../common/models/snippets.ts';
import {SHORTCUTS} from '../../core/models/shortcuts.ts';
import type {PrefsModel} from '../models/model.ts';
import {titleWithShortcut} from '../services/shortcuts.ts';
import {editSnippet, removeSnippet, snippetsOf} from '../services/snippets.ts';

/** The tools page: the terminal, the clipboard, what can be taken from the screen, and the concentration mode. */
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
}
