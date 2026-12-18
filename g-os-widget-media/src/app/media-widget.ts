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
