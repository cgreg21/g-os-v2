import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {mediaViewMetrics} from '../services/media-metrics.ts';
import {mediaCover} from '../services/media-cover.ts';
import {EMPTY, mediaControls, mediaControlsShown, mediaInfoShown, mediaRootClass, mediaVertical, type MediaState} from '../services/media-view.ts';
export type {MediaState} from '../services/media-view.ts';


/** The media part of the widget api, provided by g-os (the MPRIS players of the message list). */
interface MediaApi {
    mediaState(): MediaState;
    mediaAction(action: string): void;
    mediaCycle(): void;
    watchMedia(callback: () => void): void;
    /** Missing from the first versions of g-os. */
    createMediaProgress?(): unknown;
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


/**
 * Cover, title, artist and controls of the current MPRIS player. On the desktop it is the whole widget; in the
 * horizontal Dock the title, artist and identity give way to the controls while the item is hovered.
 */
@Component({selector: 'g-os-media-widget', templateUrl: './media-widget.gtpl'})
export class MediaWidgetComponent {
    readonly context = input.required<any>();
    private rootActor: any = null;
    private readonly current = signal<MediaState>(EMPTY);
    private readonly size = signal<[number, number]>([0, 0]);
    private readonly hovered = signal(false);
    readonly refs = {
        progress: (host: any) => {
            const bar = this.api().createMediaProgress?.();
            if (bar)
                host.add_child(bar);
        },
    };
    /**
     * Called with the root actor when the widget is mounted (see widget.ts): the size and the hover of the root
     * drive the layout. A `ref` on the root is not used because GEF cannot bind it on this path.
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
        root.connect('notify::hover', () => this.hovered.set(Boolean(root.hover)));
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

    /** In a menu of the bar or of the Dock: only there does the view follow the position in the track. */
    isPanel(): boolean {
        return this.context().target === 'desktop' && Boolean(this.context().raw?.panel);
    }

    /** On the desktop, the height is given; in a menu of the bar or of the Dock, it follows the content. */
    isConstrained(): boolean {
        return this.context().target === 'desktop' && !this.isPanel() && !this.context().instance?.legacy && !this.context().instance?.legacyPosition;
    }

    verticalDock(): boolean {
        return this.isCompact() && this.context().raw?.screen?.position !== 0;
    }

    infoShown(): boolean {
        return mediaInfoShown(this.layout());
    }

    controlsShown(): boolean {
        return mediaControlsShown(this.layout());
    }

    vertical(): boolean {
        return mediaVertical(this.layout());
    }

    rootClass(): string {
        return mediaRootClass(this.layout());
    }

    /** The view's layout flags, from its context and its hover state. */
    private layout() {
        return {compact: this.isCompact(), square: this.isSquare(), verticalDock: this.verticalDock(), hovered: this.hovered.get()};
    }

    /** The top bar: the play/pause control and the title on one line. */
    isTopbar(): boolean {
        return this.context().target === 'topbar';
    }

    playIcon(): string {
        return this.state().playing ? 'media-playback-pause' : 'media-playback-start';
    }

    topbarTitle(): string {
        const state = this.state();
        return state.artist ? `${state.title} — ${state.artist}` : state.title;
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
        return mediaCover(this.state().cover);
    }

    controls() {
        return mediaControls(this.state());
    }

    run(action: string): void {
        if (action === 'cycle')
            this.api().mediaCycle();
        else
            this.api().mediaAction(action);
    }
}
