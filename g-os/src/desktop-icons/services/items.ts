import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {classifyDesktopMount, desktopSpecialFolderIcon} from '../models/layout.ts';

/** One icon on the desktop: a file of the Desktop folder, the home folder, a drive or a network share. */
export interface DesktopItem {
    id: string;
    category: string;
    name: string;
    uri?: string;
    iconName?: string | null;
    icon?: Gio.Icon | null;
    isDirectory?: boolean;
    contentType?: string | null;
    canRename?: boolean;
    canTrash?: boolean;
    canWrite?: boolean;
    mount?: Gio.Mount;
    volume?: Gio.Volume;
    createDirectory?: boolean;
}

const ATTRIBUTES = 'standard::name,standard::display-name,standard::type,standard::icon,standard::content-type,' +
    'access::can-rename,access::can-trash,access::can-write';

export function desktopFolder(): Gio.File {
    const path = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_DESKTOP) ??
        GLib.build_filenamev([GLib.get_home_dir(), 'Desktop']);
    return Gio.File.new_for_path(path);
}

/** The themed icon of the home folder and of the XDG folders (Documents, Pictures…), or null. */
export function desktopFolderIconName(uri: string): string | null {
    if (uri === Gio.File.new_for_path(GLib.get_home_dir()).get_uri())
        return 'folder-home';
    const folders = ([
        [GLib.UserDirectory.DIRECTORY_DESKTOP, 'user-desktop'],
        [GLib.UserDirectory.DIRECTORY_DOCUMENTS, 'folder-documents'],
        [GLib.UserDirectory.DIRECTORY_PICTURES, 'folder-pictures'],
        [GLib.UserDirectory.DIRECTORY_VIDEOS, 'folder-videos'],
        [GLib.UserDirectory.DIRECTORY_DOWNLOAD, 'folder-download'],
        [GLib.UserDirectory.DIRECTORY_MUSIC, 'folder-music'],
    ] as [GLib.UserDirectory, string][]).map(([directory, iconName]) => {
        const path = GLib.get_user_special_dir(directory);
        return path ? {uri: Gio.File.new_for_path(path).get_uri(), iconName} : null;
    }).filter((folder): folder is {uri: string; iconName: string} => folder !== null);
    return desktopSpecialFolderIcon(uri, folders);
}

function fileItem(folder: Gio.File, info: Gio.FileInfo): DesktopItem {
    const file = folder.get_child(info.get_name());
    const isDirectory = info.get_file_type() === Gio.FileType.DIRECTORY;
    const contentType = info.get_content_type();
    let icon: Gio.Icon | null = null;
    try {
        if (!isDirectory && contentType)
            icon = Gio.content_type_get_icon(contentType);
    } catch {}
    return {id: `file:${file.get_uri()}`, category: 'folder', name: info.get_display_name(), uri: file.get_uri(),
        isDirectory, contentType, icon,
        canRename: info.get_attribute_boolean('access::can-rename'),
        canTrash: info.get_attribute_boolean('access::can-trash'),
        canWrite: info.get_attribute_boolean('access::can-write'),
        iconName: isDirectory ? desktopFolderIconName(file.get_uri()) ?? 'folder' : null};
}

/** Reads the Desktop folder in batches; resolves with what was read when cancelled or on error. */
export function readDesktopFolder(folder: Gio.File, cancellable: Gio.Cancellable): Promise<DesktopItem[]> {
    return new Promise(resolve => {
        const files: DesktopItem[] = [];
        folder.enumerate_children_async(ATTRIBUTES, Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_DEFAULT, cancellable,
            (directory: any, result) => {
                let enumerator: Gio.FileEnumerator;
                try { enumerator = directory.enumerate_children_finish(result); } catch { resolve(files); return; }
                const close = () => {
                    if (cancellable.is_cancelled())
                        resolve(files);
                    else
                        enumerator.close_async(GLib.PRIORITY_DEFAULT, cancellable, () => resolve(files));
                };
                const next = () => {
                    if (cancellable.is_cancelled()) {
                        resolve(files);
                        return;
                    }
                    enumerator.next_files_async(64, GLib.PRIORITY_DEFAULT, cancellable, (_source, batch) => {
                        let infos: Gio.FileInfo[];
                        try { infos = enumerator.next_files_finish(batch); } catch { close(); return; }
                        if (cancellable.is_cancelled() || !infos.length) {
                            close();
                            return;
                        }
                        for (const info of infos)
                            files.push(fileItem(folder, info));
                        next();
                    });
                };
                next();
            });
    });
}

/** The home folder, mounted drives and shares, and removable volumes not mounted yet. */
export function locationItems(monitor: Gio.VolumeMonitor): DesktopItem[] {
    const items: DesktopItem[] = [{id: 'home', category: 'home', name: 'Dossier personnel',
        uri: Gio.File.new_for_path(GLib.get_home_dir()).get_uri(), iconName: 'folder-home'}];
    const mountedVolumes = new Set<Gio.Volume>();
    for (const mount of monitor.get_mounts()) {
        const volume = mount.get_volume();
        if (volume)
            mountedVolumes.add(volume);
        const location = mount.get_default_location();
        if (!location)
            continue;
        const drive = volume?.get_drive();
        const removable = Boolean(drive?.is_removable() || drive?.is_media_removable() || mount.can_eject());
        const category = classifyDesktopMount(location.get_uri(), removable);
        if (!category)
            continue;
        items.push({id: `${category}:${mount.get_uuid?.() || location.get_uri()}`, category,
            name: mount.get_name(), uri: location.get_uri(), icon: mount.get_icon(),
            iconName: category === 'network' ? 'folder-remote-symbolic' : 'drive-removable-media-usb-symbolic', mount});
    }
    for (const volume of monitor.get_volumes()) {
        if (mountedVolumes.has(volume))
            continue;
        const drive = volume.get_drive();
        if (!drive?.is_removable() && !drive?.is_media_removable())
            continue;
        const id = volume.get_identifier(Gio.VOLUME_IDENTIFIER_KIND_UNIX_DEVICE) || volume.get_name();
        items.push({id: `removable:${id}`, category: 'removable', name: volume.get_name(),
            icon: volume.get_icon(), iconName: 'drive-removable-media-usb-symbolic', volume});
    }
    return items;
}
