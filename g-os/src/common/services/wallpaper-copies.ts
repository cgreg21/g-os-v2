import type Clutter from 'gi://Clutter';
import type { BackgroundManager } from 'resource:///org/gnome/shell/ui/background.js';

/** The wallpapers that g-os draws besides that of the desktop, by the box they are in. They follow the workspace too. */
export const wallpaperCopies = new Map<Clutter.Actor, BackgroundManager | null>();
