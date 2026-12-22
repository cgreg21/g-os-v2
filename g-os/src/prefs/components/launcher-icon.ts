import Gio from 'gi://Gio';
import {Component, computed, input, type ComputedSignal} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {browseLauncherImage, chooseLauncherIcon, launcherFile, launcherIconNames, launcherIsCustom, launcherName, launcherPreview,
    launcherWritable, resetLauncherIcon} from '../services/launcher-icon.ts';
import {ThemeIcons} from '../services/theme-icons.ts';

/** The icon of the Applications launcher (top bar or Dock): a theme icon or an image file. */
@Component({selector: 'g-os-launcher-icon', templateUrl: './launcher-icon.gtpl'})
export class LauncherIcon {
    readonly m = input.required<PrefsModel>();
    readonly target = input.required<'panel' | 'dock'>();
    readonly title = input.required<string>();
    private readonly theme = new ThemeIcons();
    private request: Gio.Cancellable | null = null;
    names!: ComputedSignal<string[]>;

    onInit(): void {
        this.names = computed(() => launcherIconNames(this.theme.names(), launcherName(this.m(), this.target()), this.target()));
    }

    onDestroy(): void {
        this.request?.cancel();
        this.theme.destroy();
    }

    file(): string {
        return launcherFile(this.m(), this.target());
    }

    name(): string {
        return this.file() ? '' : launcherName(this.m(), this.target());
    }

    writable(): boolean {
        return launcherWritable(this.m(), this.target());
    }

    custom(): boolean {
        return launcherIsCustom(this.m(), this.target());
    }

    preview(): Gio.Icon {
        return launcherPreview(this.m(), this.target());
    }

    pick(name: string): void {
        chooseLauncherIcon(this.m(), this.target(), name);
    }

    browse(): void {
        this.request?.cancel();
        this.request = new Gio.Cancellable();
        browseLauncherImage(this.m(), this.target(), this.title(), this.request);
    }

    reset(): void {
        resetLauncherIcon(this.m(), this.target());
    }
}
