import Gio from 'gi://Gio';
import {toGioIcon} from 'gnome-extension-framework/ui';

const FALLBACK_ICON = 'audio-x-generic';

/**
 * The artwork of the player as an icon. Never null: GJS cannot bind a null GIcon property ("Could not guess
 * unspecified GValue type"), so a missing or invalid artwork falls back to the generic audio icon.
 */
export function mediaCover(uri: string): any {
    try {
        if (uri)
            return toGioIcon(Gio, uri);
    } catch (error) {
        console.warn('G-OS media artwork:', error);
    }
    return toGioIcon(Gio, FALLBACK_ICON);
}
