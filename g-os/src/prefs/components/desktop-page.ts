import type Gdk from 'gi://Gdk?version=4.0';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {chooseStylePicture, stylePicture, stylePreview, type StylePicture} from '../services/style-pictures.ts';
import {chooseWallpaperFolder, nextWallpaper, wallpaperFolderName} from '../services/wallpaper-folder.ts';

/** The desktop page: the light and dark styles, the wallpaper, and which icons are shown, their size, alignment and labels. */
@Component({selector: 'g-os-desktop-page', templateUrl: './desktop-page.gtpl'})
export class DesktopPage {
    readonly m = input.required<PrefsModel>();

    readonly pictures: readonly {key: StylePicture; title: string}[] = [
        {key: 'picture-uri', title: 'Fond d’écran du style clair'}, {key: 'picture-uri-dark', title: 'Fond d’écran du style sombre'},
    ];

    onInit(): void {
        // The template then only reads them.
        for (const {key} of this.pictures) stylePreview(this.m(), key);
    }

    preview(key: StylePicture): Gdk.Texture | null {
        return stylePreview(this.m(), key);
    }

    pictureName(key: StylePicture): string {
        return this.m().s['wallpaper-enabled'] ? 'Choisi par les fonds d’écran tournants' : stylePicture(this.m(), key).get_basename() ?? '';
    }

    choosePicture(key: StylePicture): void {
        chooseStylePicture(this.m(), key);
    }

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
