import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {toGioIcon} from 'gnome-extension-framework/ui';
import type {PrefsModel} from '../models/model.ts';
import {LOGO} from './host.ts';

export type LauncherTarget = 'panel' | 'dock';

export const launcherNameKey = (target: LauncherTarget) => `${target}-launcher-icon-name`;
export const launcherFileKey = (target: LauncherTarget) => `${target}-launcher-icon-file`;

/** The icon names offered: the GNOME logo first, then the theme's names and the current one, sorted. */
export function launcherIconNames(themeNames: readonly string[], current: string): string[] {
    return [LOGO, ...[...new Set([...themeNames, current])].filter(icon => icon !== LOGO)
        .sort((first, second) => first.localeCompare(second))];
}

/** The Dock's icon names: the same list, without the theme's symbolic icons (the current one stays, to be selected). */
export function launcherGridIconNames(themeNames: readonly string[], current: string): string[] {
    return launcherIconNames(themeNames.filter(icon => !icon.endsWith('-symbolic') || icon === current), current);
}

export function launcherWritable(m: PrefsModel, target: LauncherTarget): boolean {
    return m.writable(launcherNameKey(target)) && m.writable(launcherFileKey(target));
}

/** The chosen image, the GNOME logo shipped with g-os, or a theme icon. */
export function launcherPreview(m: PrefsModel, target: LauncherTarget): Gio.Icon {
    const name = m.s[launcherNameKey(target)] || LOGO;
    const storedFile = m.s[launcherFileKey(target)] || '';
    const file = storedFile || (name === LOGO ? `${m.path}/icons/${LOGO}.svg` : '');
    return file ? new Gio.FileIcon({file: Gio.File.new_for_path(file)}) : toGioIcon(Gio, name);
}

/** Chooses a theme icon name; choosing the current one does nothing unless an image is set. */
export function chooseLauncherIcon(m: PrefsModel, target: LauncherTarget, name: string): void {
    const currentName = m.s[launcherNameKey(target)] || LOGO;
    const currentFile = m.s[launcherFileKey(target)] || '';
    if (!name || !launcherWritable(m, target) || name === currentName && !currentFile)
        return;
    m.s[launcherNameKey(target)] = name;
    m.s[launcherFileKey(target)] = '';
}

/** Puts back the GNOME logo and removes the image. */
export function resetLauncherIcon(m: PrefsModel, target: LauncherTarget): void {
    m.s[launcherFileKey(target)] = '';
    m.s[launcherNameKey(target)] = LOGO;
}

/** Asks for an image file and stores its path. The request can be cancelled by the caller. */
export function browseLauncherImage(m: PrefsModel, target: LauncherTarget, title: string, request: Gio.Cancellable): void {
    if (!m.writable(launcherFileKey(target)))
        return;
    const filter = new Gtk.FileFilter({name: 'Images'});
    filter.add_mime_type('image/*');
    new Gtk.FileDialog({title, default_filter: filter}).open(m.window, request, (dialog: any, result) => {
        try {
            const file = dialog.open_finish(result).get_path();
            if (file && m.writable(launcherFileKey(target)))
                m.s[launcherFileKey(target)] = file;
        } catch {}
    });
}
