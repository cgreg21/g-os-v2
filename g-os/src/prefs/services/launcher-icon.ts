import Gio from 'gi://Gio';
import {toGioIcon} from 'gnome-extension-framework/ui';
import type {PrefsModel} from '../models/model.ts';
import {LOGO} from './host.ts';
import {chooseImage, colorIconNames, sortedIconNames} from './theme-icons.ts';

export type LauncherTarget = 'panel' | 'dock';

export const launcherNameKey = (target: LauncherTarget) => `${target}-launcher-icon-name`;
export const launcherFileKey = (target: LauncherTarget) => `${target}-launcher-icon-file`;

/** The chosen theme icon, the GNOME logo by default. */
export const launcherName = (m: PrefsModel, target: LauncherTarget): string => m.s[launcherNameKey(target)] || LOGO;
/** The path of the chosen image, or an empty string. */
export const launcherFile = (m: PrefsModel, target: LauncherTarget): string => m.s[launcherFileKey(target)] || '';
export const launcherIsCustom = (m: PrefsModel, target: LauncherTarget): boolean => launcherFile(m, target) !== '' || launcherName(m, target) !== LOGO;

/** The icon names offered: the GNOME logo first, then those of the theme. The Dock only shows the colour ones. */
export function launcherIconNames(themeNames: readonly string[], current: string, target: LauncherTarget): string[] {
    const names = target === 'dock' ? colorIconNames(themeNames, current) : sortedIconNames(themeNames, current);
    return [LOGO, ...names.filter(name => name !== LOGO)];
}

export function launcherWritable(m: PrefsModel, target: LauncherTarget): boolean {
    return m.writable(launcherNameKey(target)) && m.writable(launcherFileKey(target));
}

/** The chosen image, the GNOME logo shipped with g-os, or a theme icon. */
export function launcherPreview(m: PrefsModel, target: LauncherTarget): Gio.Icon {
    const name = launcherName(m, target);
    const file = launcherFile(m, target) || (name === LOGO ? `${m.path}/icons/${LOGO}.svg` : '');
    return file ? new Gio.FileIcon({file: Gio.File.new_for_path(file)}) : toGioIcon(Gio, name);
}

/** Chooses a theme icon name; choosing the current one does nothing unless an image is set. */
export function chooseLauncherIcon(m: PrefsModel, target: LauncherTarget, name: string): void {
    if (!name || !launcherWritable(m, target) || name === launcherName(m, target) && !launcherFile(m, target))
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
    chooseImage(m.window, title, request, file => {
        const path = file.get_path();
        if (path && m.writable(launcherFileKey(target)))
            m.s[launcherFileKey(target)] = path;
    });
}
