import {EXTRA_PANEL_INDICATORS} from './indicator-types.ts';

type PanelZone = 'left' | 'center' | 'right';
interface PanelItem {
    id: string;
    title: string;
    zone: PanelZone;
    collapsible: boolean;
}

const item = (id: string, title: string, zone: PanelZone = 'right', collapsible = true): PanelItem =>
    ({id, title, zone, collapsible});

/** Static layout slots in their default order; dynamic application icons are not slots. */
export const PANEL_INDICATOR_REGISTRY: readonly PanelItem[] = [
    item('launcher', 'Applications', 'left'),
    item('application', 'Application active', 'left'),
    item('global-menu', 'Menu global', 'left'),
    item('clock', 'Date et heure', 'center'),
    // It folds what comes before it in its zone: nothing, until the user moves it or puts items there.
    item('collapse', 'Replier', 'right', false),
    item('search', 'Recherche'),
    item('preferences', 'Préférences'),
    item('notifications', 'Notifications'),
    item('tray', 'Applications en arrière-plan', 'right', false),
    item('wifi', 'Réseau'),
    item('bluetooth', 'Bluetooth'),
    item('sound', 'Son'),
    item('brightness', 'Luminosité'),
    item('scale', 'Taille et orientation de l’écran'),
    item('battery', 'Batterie'),
    item('accessibility', 'Accessibilité'),
    item('keyboard', 'Disposition du clavier'),
    item('dwell-click', 'Clic automatique'),
    item('screen-recording', 'Enregistrement d’écran'),
    item('screen-sharing', 'Partage d’écran'),
    item('gamemode', 'GameMode'),
    ...EXTRA_PANEL_INDICATORS.map(({id, title}) => item(id, title)),
    item('session', 'Session'),
];

export const COLLAPSIBLE_PANEL_INDICATORS = PANEL_INDICATOR_REGISTRY
    .filter(({collapsible}) => collapsible)
    .map(({id, title}) => ({id, title}));
