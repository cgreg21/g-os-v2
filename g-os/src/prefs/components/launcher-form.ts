import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {siteAddress, type Launcher} from '../../common/models/launchers.ts';
import type {PrefsModel} from '../models/model.ts';
import {defaultLook, type LauncherLook} from '../services/launchers.ts';
import {chooseImage, colorIconNames, ThemeIcons} from '../services/theme-icons.ts';

/** Something to open: its address or its command, and a name and an icon if its own do not suit. */
@Component({selector: 'g-os-launcher-form', templateUrl: './launcher-form.gtpl'})
export class LauncherForm {
    readonly m = input.required<PrefsModel>();
    readonly launcher = input.required<Launcher>();
    readonly target = signal('');
    readonly name = signal('');
    readonly icon = signal('');
    private readonly theme = new ThemeIcons();
    readonly iconNames = computed(() => colorIconNames(this.theme.names(), this.icon.get().startsWith('file:') ? '' : this.icon.get()));

    onInit(): void {
        const {target, name, icon} = this.launcher();
        this.target.set(target);
        this.name.set(name);
        this.icon.set(icon);
    }

    onDestroy(): void {
        this.theme.destroy();
    }

    look(): LauncherLook {
        return defaultLook(this.launcher());
    }

    chooseIcon(): void {
        chooseImage(this.m().window, 'Icône du raccourci', null, file => this.icon.set(file.get_uri()));
    }

    /** Its target is empty while it is not valid. */
    result(): Launcher {
        const {kind} = this.launcher();
        const typed = this.target.get().trim();
        return {kind, target: kind === 'site' ? siteAddress(typed) : typed, name: this.name.get().trim(), icon: this.icon.get()};
    }
}
