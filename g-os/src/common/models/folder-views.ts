import { isRecord } from 'gnome-extension-framework/runtime';

/** The ways a folder of the Dock opens, and the options of each: shared by the Dock and the preferences. */
export type FolderView = 'pile' | 'grille' | 'liste' | 'galerie' | 'date' | 'eventail' | 'arc' | 'automatique' | 'coverflow';

/** Their place is what the settings store: a new view goes at the end. */
export const FOLDER_VIEWS: readonly { readonly key: FolderView; readonly title: string }[] = [
    {key: 'pile', title: 'Pile'},
    {key: 'grille', title: 'Grille'},
    {key: 'liste', title: 'Liste'},
    {key: 'galerie', title: 'Galerie'},
    {key: 'date', title: 'Par date'},
    {key: 'eventail', title: 'Éventail'},
    {key: 'arc', title: 'Arc'},
    {key: 'automatique', title: 'Automatique'},
    {key: 'coverflow', title: 'Coverflow (images)'},
];

/** The views without the frame of a menu: their items are straight over the desktop, and come in again at each opening. */
const BARE: ReadonlySet<FolderView> = new Set(['pile', 'eventail', 'arc']);
export const isBareView = (view: FolderView | undefined): boolean => view !== undefined && BARE.has(view);

/** A stored view, or -1 for the default one. */
export function storedView(value: unknown): number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < FOLDER_VIEWS.length ? value : -1;
}

export interface FolderContent {
    /** Applications have no date. */
    readonly apps: boolean;
    readonly items: number;
    readonly images: number;
    /** The Dock is on the left or the right of the screen. */
    readonly side: boolean;
    /** How many items the automatic view shows as a pile. */
    readonly limit: number;
}

/** The view that shows this content: the chosen one, or the closest where it makes no sense. */
export function resolveView(chosen: FolderView, {apps, items, images, side, limit}: FolderContent): FolderView {
    if (chosen === 'automatique')
        return items <= limit ? 'pile' : 'grille';
    if (apps && (chosen === 'date' || chosen === 'coverflow'))
        return 'grille';
    if (chosen === 'coverflow' && images === 0)
        return 'galerie';
    // They open upwards, from an icon at the bottom of the screen. Without items there is only a message to show.
    if ((chosen === 'eventail' || chosen === 'arc') && (side || items === 0))
        return 'pile';
    return chosen;
}

export interface FolderViewOption {
    default: number;
    min: number;
    max: number;
    title: string;
    filesOnly?: boolean;
    choices?: string[];
}

const number = (title: string, value: number, min: number, max: number): FolderViewOption => ({default: value, min, max, title});
const choice = (title: string, choices: string[]): FolderViewOption => ({default: 0, min: 0, max: choices.length - 1, title, choices});
const ofFiles = (option: FolderViewOption): FolderViewOption => ({...option, filesOnly: true});
const TEXT = 'Taille du texte (px)';
const ICONS = 'Taille des icônes (px)';
const SPACING = 'Espace entre les icônes (px)';
const MAX_FILES = 'Nombre maximal de fichiers';
const SORT = ofFiles(choice('Tri', ['Nom : A à Z', 'Nom : Z à A', 'Taille croissante', 'Taille décroissante',
    'Date : plus anciennes d’abord', 'Date : plus récentes d’abord']));
/** The order of `SORT` with the newest files first. */
export const NEWEST_FIRST = 5;

export const FOLDER_VIEW_OPTIONS: Record<FolderView, Record<string, FolderViewOption>> = {
    pile: {
        'text-size': number(TEXT, 12, 8, 32),
        'icon-size': number(ICONS, 48, 16, 96),
        'spacing': number(SPACING, 6, 0, 48),
        'max-files': ofFiles(number(MAX_FILES, 9, 1, 100)),
        'sort-order': SORT,
    },
    grille: {
        'text-size': number(TEXT, 12, 8, 32),
        'icon-size': number(ICONS, 36, 16, 96),
        'horizontal-spacing': number('Espace horizontal (px)', 8, 0, 48),
        'vertical-spacing': number('Espace vertical (px)', 8, 0, 48),
        'columns': number('Nombre de colonnes', 4, 1, 10),
        'rows': ofFiles(number('Nombre de lignes', 6, 1, 12)),
        'sort-order': SORT,
    },
    liste: {
        'text-size': number(TEXT, 13, 8, 32),
        'icon-size': number(ICONS, 24, 16, 64),
        'width': number('Largeur (px)', 420, 240, 900),
        'details': ofFiles(choice('Détails', ['Date et taille', 'Date', 'Taille', 'Aucun'])),
        'max-files': ofFiles(number(MAX_FILES, 60, 1, 200)),
        'sort-order': SORT,
    },
    galerie: {
        'text-size': number(TEXT, 12, 8, 32),
        'icon-size': number('Taille des miniatures (px)', 128, 64, 256),
        'spacing': number(SPACING, 8, 0, 48),
        'columns': number('Nombre de colonnes', 4, 1, 8),
        'rows': ofFiles(number('Nombre de lignes', 5, 1, 12)),
        'names': choice('Noms', ['Toujours', 'Au survol']),
        'sort-order': SORT,
    },
    date: {
        'text-size': number(TEXT, 12, 8, 32),
        'icon-size': number(ICONS, 48, 16, 96),
        'spacing': number(SPACING, 8, 0, 48),
        'columns': number('Nombre de colonnes', 5, 1, 10),
        'max-files': ofFiles(number(MAX_FILES, 60, 1, 200)),
    },
    eventail: {
        'text-size': number(TEXT, 12, 8, 32),
        'icon-size': number(ICONS, 48, 16, 96),
        'spacing': number(SPACING, 6, 0, 48),
        'bend': number('Courbure (%)', 50, 0, 100),
        'max-files': ofFiles(number(MAX_FILES, 9, 1, 20)),
        'sort-order': SORT,
    },
    arc: {
        'icon-size': number(ICONS, 48, 16, 96),
        'spacing': number(SPACING, 10, 0, 48),
        'max-files': ofFiles(number(MAX_FILES, 8, 1, 20)),
        'sort-order': SORT,
    },
    coverflow: {
        'text-size': number(TEXT, 12, 8, 32),
        'icon-size': number('Hauteur des images (px)', 170, 80, 480),
        'reflection': choice('Reflet', ['Oui', 'Non']),
        'max-files': ofFiles(number('Nombre maximal d’images', 60, 1, 200)),
        'sort-order': SORT,
    },
    automatique: {
        'limit': number('En pile jusqu’à ce nombre d’éléments, en grille au-delà', 8, 1, 30),
    },
};

interface ViewSettings {
    get_value(key: string): {deep_unpack(): Record<string, Record<string, number>>};
}

/** The options of a view: the defaults, or those of the folder `folderKey` where it has its own. */
export function folderViewOptions(settings: ViewSettings, view: string, folderKey: string | null = null): Record<string, number> {
    const options = (FOLDER_VIEW_OPTIONS as Record<string, Record<string, FolderViewOption>>)[view];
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
