import {Component, computed, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {chooseShortcut} from '../services/shortcut-dialog.ts';

/** The shortcut held by a setting; a click asks for another one. */
@Component({selector: 'g-os-shortcut-row', templateUrl: './shortcut-row.gtpl'})
export class ShortcutRow {
    readonly m = input.required<PrefsModel>();
    readonly setting = input.required<string>();
    readonly title = input('Raccourci');
    readonly subtitle = input('');
    readonly value = computed<readonly string[]>(() => this.m().s[this.setting()]);
    private readonly fallback = computed<readonly string[]>(() => this.m().settings.get_default_value(this.setting())!.deepUnpack() as string[]);
    readonly isCustom = computed(() => this.value().join() !== this.fallback().join());

    change(): void {
        chooseShortcut(this.m(), this.setting());
    }

    reset(): void {
        this.m().s[this.setting()] = [...this.fallback()];
    }
}
