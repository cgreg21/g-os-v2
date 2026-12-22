import Gio from 'gi://Gio';
import {Component, computed, input, signal} from 'gnome-extension-framework/runtime';
import {DEFAULT_FOLDER_PRESENTATION, type AppFolder, type FolderPresentation} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';
import {chooseImage, colorIconNames, ThemeIcons} from '../services/theme-icons.ts';

const COUNTS = [1, 4, 6, 9];
/** Preview icon sizes of the editor: 0 computes the size from the Dock icons. */
const CELL_SIZES = [0, 14, 20, 28];

/** The content of the folder dialog: name, opening view, icon and applications. */
@Component({selector: 'g-os-app-folder-form', templateUrl: './app-folder-dialog.gtpl'})
export class AppFolderForm {
    readonly m = input.required<PrefsModel>();
    readonly folder = input.required<AppFolder>();
    readonly name = signal('');
    readonly view = signal(0);
    /** A theme icon name, the URI of an image, or empty for the preview of the applications. */
    readonly icon = signal('');
    readonly previewIcon = 'view-grid-symbolic';
    private readonly theme = new ThemeIcons();
    readonly iconNames = computed(() => colorIconNames(this.theme.names(), this.icon.get().startsWith('file:') ? '' : this.icon.get()));
    readonly presentation = signal<FolderPresentation>({...DEFAULT_FOLDER_PRESENTATION});
    readonly query = signal('');
    readonly selected = new Set<string>();
    readonly apps = Gio.AppInfo.get_all().filter(info => info.get_id()?.endsWith('.desktop') && info.should_show())
        .sort((first, second) => first.get_display_name().localeCompare(second.get_display_name()))
        .map(info => ({id: info.get_id()!, name: info.get_display_name(), search: info.get_display_name().toLocaleLowerCase(),
            icon: info.get_icon()}));

    onInit(): void {
        this.name.set(this.folder().name);
        this.view.set(this.folder().view + 1);
        this.icon.set(this.folder().icon);
        this.presentation.set({...this.folder().presentation});
        for (const id of this.folder().apps)
            this.selected.add(id);
    }

    onDestroy(): void {
        this.theme.destroy();
    }

    /** The index of the preview count among its choices (1, 4, 6 or 9 applications). */
    cellSizeIndex(): number {
        return Math.max(0, CELL_SIZES.indexOf(this.presentation.get().cellSize));
    }

    countIndex(): number {
        return COUNTS.indexOf(this.presentation.get().count);
    }

    /** Sets a choice of the presentation: `index` is its position in the choices of the editor. */
    setChoice(key: 'count' | 'layout' | 'background' | 'cellSize' | 'activity' | 'hover', index: number): void {
        const value = key === 'count' ? COUNTS[index] ?? 4 : key === 'cellSize' ? CELL_SIZES[index] ?? 0 : index;
        this.presentation.set({...this.presentation.get(), [key]: value});
    }

    setFlag(key: 'shadow' | 'badge', value: boolean): void {
        this.presentation.set({...this.presentation.get(), [key]: value});
    }

    toggle(id: string, active: boolean): void {
        if (active)
            this.selected.add(id);
        else
            this.selected.delete(id);
    }

    chooseIcon(): void {
        chooseImage(this.m().window, 'Icône du dossier', null, file => this.icon.set(file.get_uri()));
    }

    result(): AppFolder {
        return {id: this.folder().id, name: this.name.get().trim(), apps: [...this.selected], icon: this.icon.get(), view: this.view.get() - 1,
            presentation: this.presentation.get()};
    }
}
