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

/** The choices of each presentation option, in the order of its numeric value (the editor and the tests use them). */
export const FOLDER_PRESENTATION_CHOICES = {
    count: ['1', '4', '6', '9'],
    layout: ['Grille', 'Pile décalée', 'Mosaïque'],
    background: ['Aucun', 'Tuile', 'Cadre'],
    activity: ['Aucun', 'Un point si une application tourne', 'Un point par application ouverte'],
    hover: ['Aucune', 'Agrandir', 'Écarter les icônes'],
} as const;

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
    get_value(key: string): {deep_unpack(): Record<string, Record<string, number>>};
}

interface FolderViewOption {
    default: number;
    min: number;
    max: number;
    title: string;
    filesOnly?: boolean;
    choices?: string[];
}

export function readAppFolders(settings: FolderSettings): AppFolder[] {
    try {
        const value = JSON.parse(settings.get_string?.('dock-app-folders') ?? '[]');
        if (!Array.isArray(value))
            return [];
        const ids = new Set<string>();
        const applications = new Set<string>();
        const folders: AppFolder[] = [];
        for (const folder of value) {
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
                view: folder.view === 0 || folder.view === 1 ? folder.view : -1,
                presentation: readFolderPresentation(folder.presentation),
            });
        }
        return folders;
    } catch {
        return [];
    }
}

export function writeAppFolders(settings: FolderSettings, folders: AppFolder[]): boolean {
    if (!settings.is_writable('dock-app-folders'))
        return false;
    return settings.set_string('dock-app-folders', JSON.stringify(folders));
}

const FOLDER_SORT_CHOICES = ['Nom : A à Z', 'Nom : Z à A', 'Taille croissante', 'Taille décroissante',
    'Date : plus anciennes d’abord', 'Date : plus récentes d’abord'];

export const FOLDER_VIEW_OPTIONS: Record<string, Record<string, FolderViewOption>> = {
    pile: {
        'text-size': {default: 12, min: 8, max: 32, title: 'Taille du texte (px)'},
        'icon-size': {default: 48, min: 16, max: 96, title: 'Taille des icônes (px)'},
        'spacing': {default: 6, min: 0, max: 48, title: 'Espace entre les icônes (px)'},
        'max-files': {default: 9, min: 1, max: 100, title: 'Nombre maximal de fichiers', filesOnly: true},
        'sort-order': {default: 0, min: 0, max: 5, title: 'Tri', choices: FOLDER_SORT_CHOICES, filesOnly: true},
    },
    grille: {
        'text-size': {default: 10, min: 8, max: 32, title: 'Taille du texte (px)'},
        'icon-size': {default: 36, min: 16, max: 96, title: 'Taille des icônes (px)'},
        'horizontal-spacing': {default: 8, min: 0, max: 48, title: 'Espace horizontal (px)'},
        'vertical-spacing': {default: 8, min: 0, max: 48, title: 'Espace vertical (px)'},
        'columns': {default: 4, min: 1, max: 10, title: 'Nombre de colonnes'},
        'rows': {default: 6, min: 1, max: 12, title: 'Nombre de lignes', filesOnly: true},
        'sort-order': {default: 0, min: 0, max: 5, title: 'Tri', choices: FOLDER_SORT_CHOICES, filesOnly: true},
    },
};

export function folderViewOptions(settings: FolderSettings, view: string, folderKey: string | null = null): Record<string, number> {
    const options = FOLDER_VIEW_OPTIONS[view];
    if (!options)
        return {};

    let raw: unknown;
    try {
        raw = settings.get_value('dock-view-options').deep_unpack();
    } catch {
        raw = {};
    }
    const stored = raw && typeof raw === 'object' && !Array.isArray(raw)
        ? raw as Record<string, unknown> : {};
    const isRecord = (value: unknown): value is Record<string, unknown> =>
        Boolean(value) && typeof value === 'object' && !Array.isArray(value);
    const defaults = isRecord(stored[view]) ? stored[view] : {};
    const overrideValue = folderKey ? stored[`${folderKey}:${view}`] : null;
    const overrides = isRecord(overrideValue) ? overrideValue : {};

    return Object.fromEntries(Object.entries(options).map(([key, spec]) => {
        const isValid = (value: unknown): value is number =>
            typeof value === 'number' && Number.isInteger(value) &&
            value >= spec.min && value <= spec.max;
        let value = isValid(defaults[key]) ? defaults[key] : spec.default;
        if (isValid(overrides[key]))
            value = overrides[key];
        return [key, value];
    }));
}