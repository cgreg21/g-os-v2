import Gio from 'gi://Gio';
import {Component, input, signal} from 'gnome-extension-framework/runtime';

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

/** The media part of the widget api, provided by g-os (the MPRIS players of the message list). */
interface MediaApi {
    mediaState(): MediaState;
    mediaAction(action: string): void;
    mediaCycle(): void;
    watchMedia(callback: () => void): void;
}

const EMPTY: MediaState = {player: null, title: 'Aucune lecture', artist: 'Aucun lecteur actif', identity: 'Lecteur média',
    cover: '', playing: false, canPlay: false, canPrevious: false, canNext: false, playerCount: 0};

const CONTROLS = [
    ['previous', 'media-skip-backward', 'Piste précédente'],
    ['playPause', 'media-playback-start', 'Lire'],
    ['next', 'media-skip-forward', 'Piste suivante'],
    ['cycle', 'multimedia-player', 'Lecteur suivant'],
] as const;

/** Sizes of the cover, the controls and their icons for a width, a height and a format. */
export function mediaViewMetrics({width, height, iconSize, compact, square, constrainedHeight}: {width: number; height: number;
    iconSize: number; compact: boolean; square: boolean; constrainedHeight: boolean}) {
    if (square)
        return {cover: Math.max(1, iconSize), control: 0, controlIcon: 0, showArtist: false, showIdentity: false};
    if (compact) {
        const size = Math.max(12, Math.min(32, iconSize - 4));
        const control = Math.max(12, Math.min(24, iconSize - 4));
        return {cover: size, control, controlIcon: Math.max(10, Math.min(16, control - 6)),
            showArtist: iconSize >= 32, showIdentity: false};
    }
    const innerWidth = Math.max(1, width - 16);
    const control = Math.max(20, Math.min(36, Math.floor((innerWidth - 12) / 4)));
    const maxHeight = constrainedHeight && height > 0 ? Math.max(24, height - 16 - control - 8) : 88;
    const cover = Math.max(24, Math.min(88, Math.floor(innerWidth * 0.3), maxHeight));
    return {cover, control, controlIcon: Math.max(12, Math.min(20, control - 10)),
        showArtist: !constrainedHeight || height <= 0 || height >= 80,
        showIdentity: innerWidth >= 180 && (!constrainedHeight || height <= 0 || height >= 130)};
}

/**
 * Cover, title, artist and controls of the current MPRIS player. On the desktop it is the whole widget; in the
 * horizontal Dock the title, artist and identity give way to the controls while the item is hovered.
 */
@Component({selector: 'g-os-media-widget', templateUrl: './media-widget.gtpl'})
export class MediaWidgetComponent {
    readonly context = input.required<any>();
    /** The information box: the widget's drag handle on the desktop. */
    info: any = null;
    private readonly current = signal<MediaState>(EMPTY);
    private readonly size = signal<[number, number]>([0, 0]);
    private readonly hovered = signal(false);
    readonly refs = {
        root: (root: any) => {
            root.connect('notify::allocation', () => {
                const [width, height] = this.size.get();
                if (width !== root.width || height !== root.height)
                    this.size.set([root.width, root.height]);
            });
            root.connect('notify::hover', () => this.hovered.set(Boolean(root.hover)));
        },
        info: (info: any) => {
            this.info = info;
        },
    };

    onInit(): void {
        const api = this.api();
        this.current.set(api.mediaState());
        api.watchMedia(() => this.current.set(api.mediaState()));
    }

    private api(): MediaApi {
        return this.context().api as unknown as MediaApi;
    }

    isDockItem(): boolean {
        return this.context().target === 'dock';
    }

    isSquare(): boolean {
        return Boolean(this.context().square);
    }

    /** The horizontal Dock item shows the controls with the title; the square one shows only the cover. */
    isCompact(): boolean {
        return this.isDockItem() && !this.isSquare();
    }

    iconPixels(): number {
        return this.context().iconSize ?? 48;
    }

    isConstrained(): boolean {
        return this.context().target === 'desktop' && !this.context().instance?.legacy && !this.context().instance?.legacyPosition;
    }

    verticalDock(): boolean {
        return this.isCompact() && this.context().raw?.screen?.position !== 0;
    }

    infoShown(): boolean {
        return !this.verticalDock() && !(this.isCompact() && this.hovered.get());
    }

    controlsShown(): boolean {
        return !this.isCompact() || this.verticalDock() || this.hovered.get();
    }

    vertical(): boolean {
        return !this.isCompact() || this.verticalDock();
    }

    rootClass(): string {
        return `g-os-media-view${this.isCompact() ? ' g-os-media-compact' : ''}${this.isSquare() ? ' g-os-media-square' : ''}` +
            `${this.verticalDock() ? ' g-os-media-vertical' : ''}`;
    }

    state(): MediaState {
        return this.current.get();
    }

    metrics() {
        const [width, height] = this.size.get();
        return mediaViewMetrics({width: width > 0 ? width : this.isCompact() ? 180 : 240, height, iconSize: this.iconPixels(),
            compact: this.isCompact(), square: this.isSquare(), constrainedHeight: this.isConstrained()});
    }

    cover(): any {
        const uri = this.state().cover;
        try {
            return uri ? new Gio.FileIcon({file: Gio.File.new_for_uri(uri)}) : null;
        } catch (error) {
            console.warn('G-OS media artwork:', error);
            return null;
        }
    }

    controls() {
        const state = this.state();
        const enabled: Record<string, boolean> = {previous: state.canPrevious, playPause: state.canPlay, next: state.canNext,
            cycle: state.playerCount > 1};
        return CONTROLS.map(([action, icon, name]) => ({
            action, enabled: enabled[action], visible: action !== 'cycle' || state.playerCount > 1,
            icon: action === 'playPause' && state.playing ? 'media-playback-pause' : icon,
            name: action === 'playPause' && state.playing ? 'Mettre en pause' : name,
            style: action === 'playPause' ? 'button g-os-media-control g-os-media-control-primary' : 'icon-button g-os-media-control',
        }));
    }

    run(action: string): void {
        if (action === 'cycle')
            this.api().mediaCycle();
        else
            this.api().mediaAction(action);
    }
}
