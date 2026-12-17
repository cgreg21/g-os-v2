export type DetectedBackgroundApps = Record<string, string>;
export type BackgroundAppIconOverrides = Record<string, string>;

export function readDetectedBackgroundApps(settings: any): DetectedBackgroundApps {
    try {
        const value = settings.get_value('background-apps-detected').deep_unpack();
        if (!value || typeof value !== 'object' || Array.isArray(value))
            return {};
        return Object.fromEntries(Object.entries(value as Record<string, unknown>)
            .filter(([id, name]) => id && typeof name === 'string')) as DetectedBackgroundApps;
    } catch {
        return {};
    }
}

export function readBackgroundAppIconOverrides(settings: any): BackgroundAppIconOverrides {
    try {
        const value = settings.get_value('background-app-icon-overrides').deep_unpack();
        if (!value || typeof value !== 'object' || Array.isArray(value))
            return {};
        return Object.fromEntries(Object.entries(value as Record<string, unknown>)
            .filter(([id, name]) => id && typeof name === 'string')) as BackgroundAppIconOverrides;
    } catch {
        return {};
    }
}

export function writeDetectedBackgroundApps(GLib: any, settings: any,
    detected: DetectedBackgroundApps): boolean {
    const clean = Object.fromEntries(Object.entries(detected)
        .filter(([id, name]) => id && name)
        .sort(([first], [second]) => first.localeCompare(second)));
    if (!settings.is_writable('background-apps-detected'))
        return false;
    return settings.set_value('background-apps-detected',
        new GLib.Variant('a{ss}', clean));
}

export function setBackgroundAppIconOverride(GLib: any, settings: any,
    appId: string, iconName: string | null): boolean {
    if (!appId || !settings.is_writable('background-app-icon-overrides'))
        return false;
    const overrides = readBackgroundAppIconOverrides(settings);
    if (iconName)
        overrides[appId] = iconName;
    else
        delete overrides[appId];
    return settings.set_value('background-app-icon-overrides',
        new GLib.Variant('a{ss}', overrides));
}

export function symbolicIconNames(themeNames: readonly string[], current = ''): string[] {
    return [...new Set([
        ...themeNames.filter(name => name.endsWith('-symbolic')),
        ...(current.endsWith('-symbolic') ? [current] : []),
    ])].sort((first, second) => first.localeCompare(second));
}
