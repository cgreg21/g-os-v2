import Gio from 'gi://Gio';
import {toGioIcon} from 'gnome-extension-framework/ui';

/** The artwork of the player as an icon; no icon when there is no artwork or its URI is not valid. */
export function mediaCover(uri: string): any {
    try {
        return uri ? toGioIcon(Gio, uri) : null;
    } catch (error) {
        console.warn('G-OS media artwork:', error);
        return null;
    }
}
