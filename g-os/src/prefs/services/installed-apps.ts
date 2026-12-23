import Gio from 'gi://Gio';

export interface InstalledApp {
    readonly id: string;
    readonly name: string;
    /** Its name as it is searched. */
    readonly search: string;
    readonly icon: Gio.Icon | null;
}

/** The applications of the menu, by name. */
export function installedApps(): InstalledApp[] {
    return Gio.AppInfo.get_all().filter(info => info.get_id()?.endsWith('.desktop') && info.should_show())
        .sort((first, second) => first.get_display_name().localeCompare(second.get_display_name()))
        .map(info => ({id: info.get_id()!, name: info.get_display_name(), search: info.get_display_name().toLocaleLowerCase(), icon: info.get_icon()}));
}
