import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';

export interface InstalledApp {
    readonly id: string;
    readonly name: string;
    /** Its name as it is searched. */
    readonly search: string;
    readonly icon: Gio.Icon;
    readonly installed: boolean;
}

const describe = (id: string, info: Gio.AppInfo | null): InstalledApp => {
    const name = info?.get_display_name() ?? id.replace(/\.desktop$/, '');
    return {id, name, search: name.toLocaleLowerCase(),
        icon: info?.get_icon() ?? new Gio.ThemedIcon({name: 'application-x-executable'}), installed: info !== null};
};

/** The applications of the menu, by name. */
export function installedApps(): InstalledApp[] {
    return Gio.AppInfo.get_all().filter(info => info.get_id()?.endsWith('.desktop') && info.should_show())
        .map(info => describe(info.get_id()!, info))
        .sort((first, second) => first.name.localeCompare(second.name));
}

/** An application by its desktop file; one that was removed keeps the name of its file. */
export function installedApp(id: string): InstalledApp {
    let info: Gio.AppInfo | null = null;
    try {
        info = GioUnix.DesktopAppInfo.new(id);
    } catch {
        // GJS throws when the file is missing.
    }
    return describe(id, info);
}
