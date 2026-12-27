import { readList } from 'gnome-extension-framework/runtime';
import { storedView } from './folder-views.ts';

/** How the icon of an application folder shows its applications (`presentation` of each folder). */
export interface FolderPresentation {
    /** Applications shown in the preview: 1, 4, 6 or 9. */
    count: number;
    /** 0 grid, 1 offset stack (pile décalée), 2 mosaic. */
    layout: number;
    /** 0 none, 1 translucent tile, 2 frame. */
    background: number;
    /** Size of each preview icon in pixels; 0 computes it from the Dock icon size. */
    cellSize: number;
    /** A contour shadow under each preview icon. */
    shadow: boolean;
    /** A small count of applications in a corner of the icon. */
    badge: boolean;
    /** 0 none, 1 one dot when an application runs, 2 one dot per running application (up to four). */
    activity: number;
    /** 0 none, 1 enlarge, 2 spread the icons apart, when hovered. */
    hover: number;
}

export interface AppFolder {
    id: string;
    name: string;
    apps: string[];
    icon: string;
    view: number;
    presentation: FolderPresentation;
}

export const DEFAULT_FOLDER_PRESENTATION: FolderPresentation = {
    count: 4, layout: 0, background: 0, cellSize: 0, shadow: false, badge: false, activity: 1, hover: 0,
};

const COUNTS = [1, 4, 6, 9];

/** Reads the presentation of a stored folder; anything missing or out of range falls back to the default. */
export function readFolderPresentation(raw: any): FolderPresentation {
    const value = raw && typeof raw === 'object' ? raw : {};
    const pick = (key: keyof FolderPresentation, min: number, max: number): number => {
        const number = Number(value[key]);
        return Number.isInteger(number) && number >= min && number <= max ? number : DEFAULT_FOLDER_PRESENTATION[key] as number;
    };
    const flag = (key: keyof FolderPresentation): boolean =>
        typeof value[key] === 'boolean' ? value[key] : DEFAULT_FOLDER_PRESENTATION[key] as boolean;
    const count = Number(value.count);
    return {
        count: COUNTS.includes(count) ? count : DEFAULT_FOLDER_PRESENTATION.count,
        layout: pick('layout', 0, 2),
        background: pick('background', 0, 2),
        cellSize: pick('cellSize', 0, 96),
        shadow: flag('shadow'),
        badge: flag('badge'),
        activity: pick('activity', 0, 2),
        hover: pick('hover', 0, 2),
    };
}

interface FolderSettings {
    get_string?(key: string): string;
    is_writable(key: string): boolean;
    set_string(key: string, value: string): boolean;
}

export function readAppFolders(settings: FolderSettings): AppFolder[] {
    const ids = new Set<string>();
    const applications = new Set<string>();
    const folders: AppFolder[] = [];
    for (const folder of readList(settings.get_string?.('dock-app-folders') ?? '[]')) {
        if (!folder || typeof folder.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(folder.id) ||
            typeof folder.name !== 'string' || !Array.isArray(folder.apps) || ids.has(folder.id))
            continue;

        ids.add(folder.id);
        const apps: string[] = [];
        for (const app of folder.apps) {
            if (typeof app !== 'string' || !app.endsWith('.desktop') || applications.has(app))
                continue;

            applications.add(app);
            apps.push(app);
        }

        folders.push({
            id: folder.id,
            name: folder.name.trim() || 'Applications',
            apps,
            icon: typeof folder.icon === 'string' ? folder.icon : '',
            view: storedView(folder.view),
            presentation: readFolderPresentation(folder.presentation),
        });
    }
    return folders;
}

export function writeAppFolders(settings: FolderSettings, folders: AppFolder[]): boolean {
    if (!settings.is_writable('dock-app-folders'))
        return false;
    return settings.set_string('dock-app-folders', JSON.stringify(folders));
}
