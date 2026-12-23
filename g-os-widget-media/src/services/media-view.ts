import type {CompactView} from '../../../g-os/types/compact-view.js';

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
    /** Of the track, in seconds; 0 when it is not known. Missing from the first versions of g-os. */
    length?: number;
};

export const EMPTY: MediaState = {player: null, title: 'Aucune lecture', artist: 'Aucun lecteur actif', identity: 'Lecteur média',
    cover: '', playing: false, canPlay: false, canPrevious: false, canNext: false, playerCount: 0};

const CONTROLS = [
    ['previous', 'media-skip-backward-symbolic', 'Piste précédente'],
    ['playPause', 'media-playback-start-symbolic', 'Lire'],
    ['next', 'media-skip-forward-symbolic', 'Piste suivante'],
    ['cycle', 'multimedia-player-symbolic', 'Lecteur suivant'],
] as const;

/** The buttons of the player: their enabled and visible state, and the play or pause icon and name. */
export function mediaControls(state: MediaState) {
    const enabled: Record<string, boolean> = {previous: state.canPrevious, playPause: state.canPlay, next: state.canNext,
        cycle: state.playerCount > 1};
    return CONTROLS.map(([action, icon, name]) => ({
        action, enabled: enabled[action], visible: action !== 'cycle' || state.playerCount > 1,
        icon: action === 'playPause' && state.playing ? 'media-playback-pause-symbolic' : icon,
        name: action === 'playPause' && state.playing ? 'Mettre en pause' : name,
        style: action === 'playPause' ? 'button g-os-media-control g-os-media-control-primary' : 'icon-button g-os-media-control',
    }));
}

/** What g-os shows in the bar and in the Dock; `position` goes from 0 to 1. */
export function mediaCompact(state: MediaState, position: number | null, run: (action: string) => void): CompactView {
    return {
        pictures: [{cover: state.cover, icon: 'audio-x-generic-symbolic'}],
        title: state.title,
        detail: state.artist,
        progress: position,
        controls: state.player ? mediaControls(state).filter(({visible}) => visible)
            .map(({action, icon, name, enabled}) => ({icon, name, enabled, primary: action === 'playPause', run: () => run(action)})) : [],
        showControl: !state.playing,
    };
}
