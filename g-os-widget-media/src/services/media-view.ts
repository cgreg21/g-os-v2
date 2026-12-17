import Gio from 'gi://Gio';
import {toGioIcon} from 'gnome-extension-framework/ui';

export type MediaState = {
    player: any;
    title: string;
    artist: string;
    identity: string;
    cover: string;
    playing: boolean;
    canPlay: boolean;
    canPrevious: boolean;
    canNext: boolean;
    playerCount: number;
};

export const EMPTY: MediaState = {player: null, title: 'Aucune lecture', artist: 'Aucun lecteur actif', identity: 'Lecteur média',
    cover: '', playing: false, canPlay: false, canPrevious: false, canNext: false, playerCount: 0};


const CONTROLS = [
    ['previous', 'media-skip-backward', 'Piste précédente'],
    ['playPause', 'media-playback-start', 'Lire'],
    ['next', 'media-skip-forward', 'Piste suivante'],
    ['cycle', 'multimedia-player', 'Lecteur suivant'],
] as const;

/** What the view shows at its layout: compact is the horizontal Dock item, square the Dock item with only a cover. */
export interface MediaViewLayout {
    readonly compact: boolean;
    readonly square: boolean;
    readonly verticalDock: boolean;
    readonly hovered: boolean;
}

export function mediaRootClass({compact, square, verticalDock}: MediaViewLayout): string {
    return `g-os-media-view${compact ? ' g-os-media-compact' : ''}${square ? ' g-os-media-square' : ''}` +
        `${verticalDock ? ' g-os-media-vertical' : ''}`;
}

/** Whether the children stack vertically: the desktop and the vertical Dock always, the horizontal Dock item never. */
export const mediaVertical = ({compact, verticalDock}: MediaViewLayout): boolean => !compact || verticalDock;

/** The title, artist and identity give way to the controls while the horizontal Dock item is hovered. */
export const mediaInfoShown = ({compact, verticalDock, hovered}: MediaViewLayout): boolean =>
    !verticalDock && !(compact && hovered);

export const mediaControlsShown = ({compact, verticalDock, hovered}: MediaViewLayout): boolean =>
    !compact || verticalDock || hovered;

/** The buttons of the player: their enabled and visible state, and the play or pause icon and name. */
export function mediaControls(state: MediaState) {
    const enabled: Record<string, boolean> = {previous: state.canPrevious, playPause: state.canPlay, next: state.canNext,
        cycle: state.playerCount > 1};
    return CONTROLS.map(([action, icon, name]) => ({
        action, enabled: enabled[action], visible: action !== 'cycle' || state.playerCount > 1,
        icon: action === 'playPause' && state.playing ? 'media-playback-pause' : icon,
        name: action === 'playPause' && state.playing ? 'Mettre en pause' : name,
        style: action === 'playPause' ? 'button g-os-media-control g-os-media-control-primary' : 'icon-button g-os-media-control',
    }));
}

/** The artwork of the player as an icon; no icon when there is no artwork or its URI is not valid. */
export function mediaCover(uri: string): any {
    try {
        return uri ? toGioIcon(Gio, uri) : null;
    } catch (error) {
        console.warn('G-OS media artwork:', error);
        return null;
    }
}
