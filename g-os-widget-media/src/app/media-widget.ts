import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {mediaViewMetrics} from '../services/media-metrics.ts';
import {coverStyle} from '../services/media-drawing.ts';
import {EMPTY, mediaControls, type MediaState} from '../services/media-view.ts';
import {MediaDockComponent} from './media-dock.ts';
export type {MediaState} from '../services/media-view.ts';

/** The media part of the widget api, provided by g-os (the MPRIS players of the message list). */
interface MediaApi {
    mediaState(): MediaState;
    mediaAction(action: string): void;
    mediaCycle(): void;
    watchMedia(callback: () => void): void;
    /** These two are missing from the first versions of g-os. */
    createMediaProgress?(): unknown;
    mediaPosition?(): Promise<number | null>;
    every(milliseconds: number, callback: () => void): void;
}


/** The first actor below `actor` (itself included) that has the style class. */
function findActor(actor: any, styleClass: string): any {
    if (!actor)
        return null;
    if (actor.has_style_class_name?.(styleClass))
        return actor;
    for (const child of actor.get_children?.() ?? []) {
        const found = findActor(child, styleClass);
        if (found)
            return found;
    }
    return null;
}


/** The round corners of the cover. */
const COVER_RADIUS = 10;

/** Cover, title, artist and controls of the current MPRIS player: the whole card on the desktop, one line in the top bar. */
@Component({selector: 'g-os-media-widget', templateUrl: './media-widget.gtpl', imports: [MediaDockComponent]})
export class MediaWidgetComponent {
    readonly context = input.required<any>();
    private rootActor: any = null;
    private readonly current = signal<MediaState>(EMPTY);
    private readonly size = signal<[number, number]>([0, 0]);
    /** How far the track is in the Dock, from 0 to 1; null when the player does not tell. */
    readonly position = signal<number | null>(null);
    readonly refs = {
        progress: (host: any) => {
            const bar = this.api().createMediaProgress?.();
            if (bar)
                host.add_child(bar);
        },
    };
    /**
     * Called with the root actor when the widget is mounted (see widget.ts): its size drives the layout. A `ref` on the
     * root is not used because GEF cannot bind it on this path.
     */
    attach(root: any): void {
        if (this.rootActor === root)
            return;
        this.rootActor = root;
        root.connect('notify::allocation', () => {
            const [width, height] = this.size.get();
            if (width !== root.width || height !== root.height)
                this.size.set([root.width, root.height]);
        });
        // The boxes GEF puts around the content learn that it expands only when something in it changes.
        const content = findActor(root, 'g-os-media-dock') ?? findActor(root, 'g-os-media-header');
        for (let box = content?.get_parent(); box && box !== root; box = box.get_parent()) {
            box.x_expand = true;
            box.y_expand = this.isConstrained();
        }
    }

    /**
     * The information box: the widget's drag handle on the desktop. Found in the tree rather than through a
     * `ref`: a `ref` on an element nested in `@else` reaches St.BoxLayout's set_property and cannot be bound.
     */
    get info(): any {
        return findActor(this.rootActor, 'g-os-media-info');
    }

    onInit(): void {
        const api = this.api();
        const changed = () => {
            const state = api.mediaState();
            // Only a local file: the Shell waits for the picture of a style. g-os brings the ones of the web.
            this.current.set({...state, cover: state.cover.startsWith('file://') ? state.cover : ''});
            if (this.isDock()) void this.follow();
        };
        changed();
        api.watchMedia(changed);
        // A player never announces its position.
        if (this.isDock())
            api.every(1000, () => { if (this.state().playing && this.rootActor?.mapped) void this.follow(); });
    }

    private async follow(): Promise<void> {
        const {length = 0} = this.state();
        const seconds = length > 0 ? await this.api().mediaPosition?.() ?? null : null;
        this.position.set(seconds === null ? null : Math.min(1, seconds / length));
    }

    private api(): MediaApi {
        return this.context().api as unknown as MediaApi;
    }

    isDock(): boolean {
        return this.context().target === 'dock';
    }

    isDesktop(): boolean {
        return this.context().target === 'desktop';
    }

    isSquare(): boolean {
        return Boolean(this.context().square);
    }

    /** The widget is turned with a vertical Dock, on the left (1) or on the right: this turns its pictures back. */
    dockAngle(): number {
        const position = this.context().raw?.screen?.position ?? 0;
        return position === 0 || this.isSquare() ? 0 : position === 1 ? -90 : 90;
    }

    iconPixels(): number {
        return this.context().iconSize ?? 48;
    }

    /** In a menu of the bar or of the Dock: only there does the view follow the position in the track. */
    isPanel(): boolean {
        return this.isDesktop() && Boolean(this.context().raw?.panel);
    }

    /** On the desktop, the height is given; in a menu of the bar or of the Dock, it follows the content. */
    isConstrained(): boolean {
        return this.isDesktop() && !this.isPanel() && !this.context().instance?.legacy && !this.context().instance?.legacyPosition;
    }

    rootClass(): string {
        return this.isTopbar() ? 'g-os-media-topbar' : this.isDesktop() ? 'g-os-media-view' : this.isSquare() ? 'g-os-media-dock-square' : 'g-os-media-dock-large';
    }

    /** The top bar: the play/pause control and the title on one line. */
    isTopbar(): boolean {
        return this.context().target === 'topbar';
    }

    playIcon(): string {
        return this.state().playing ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic';
    }

    /** Also the name of the widget for screen readers and for the tooltip of the Dock. */
    trackName(): string {
        const state = this.state();
        return state.artist && state.player ? `${state.title} — ${state.artist}` : state.title;
    }

    state(): MediaState {
        return this.current.get();
    }

    metrics() {
        const [width, height] = this.size.get();
        return mediaViewMetrics({width: width > 0 ? width : 240, height, constrainedHeight: this.isConstrained()});
    }

    coverStyle(): string {
        return coverStyle(this.state().cover, this.metrics().cover, COVER_RADIUS);
    }

    controls() {
        return mediaControls(this.state());
    }

    readonly run = (action: string): void => {
        if (action === 'cycle')
            this.api().mediaCycle();
        else
            this.api().mediaAction(action);
    };
}
