import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {chooseWallpaperFolder, nextWallpaper, wallpaperFolderName} from '../services/wallpaper-folder.ts';

/** The desktop page: the wallpaper, and which icons are shown, their size, alignment and labels. */
@Component({selector: 'g-os-desktop-page', templateUrl: './desktop-page.gtpl'})
export class DesktopPage {
    readonly m = input.required<PrefsModel>();

    folderName(): string {
        return wallpaperFolderName(this.m().s['wallpaper-folder']);
    }

    chooseFolder(): void {
        chooseWallpaperFolder(this.m());
    }

    nextWallpaper(): void {
        nextWallpaper(this.m());
    }
}
