import Clutter from 'gi://Clutter';
import St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import {CoverflowScene} from './coverflow-scene.ts';
import {createBackdrop} from '../../blur/components/backdrop.ts';

/** One window of the Cover Flow: a live clone of the window (or an icon) in a clipped card. */
@Component({selector: 'g-os-coverflow-card', templateUrl: './coverflow-card.gtpl'})
export class CoverflowCard {
    readonly window = input<any>();
    readonly title = input('Fenêtre');
    readonly onActivate = input<() => void>(() => {});
    viewport: St.Widget | null = null;
    clone: Clutter.Actor | null = null;

    /** The window's surface, copied by the clone; null for a window without one (the icon is shown instead). */
    get source(): Clutter.Actor | null {
        return this.window().get_compositor_private?.() ?? null;
    }

    readonly refs = {
        viewport: (viewport: St.Widget) => { this.viewport = viewport; },
        clone: (clone: Clutter.Actor) => { this.clone = clone; },
    };
}

/** A card for `window`, as the Cover Flow lays it out: `{window, button, viewport, clone, source}`. */
export function createCoverflowCard(window: any, onActivate: () => void) {
    const view = mountShellView(CoverflowCard, {window, title: window.get_title?.() || 'Fenêtre', onActivate});
    const button = view.view.node as St.Button;
    const {viewport, clone, source} = view.instance;
    return {window, button, viewport, clone, source};
}

/** The scene and its title label, plus the backdrop that blurs what is behind them: `{scene, title, backdrop}`. */
export function createCoverflowScene() {
    const view = mountShellView(CoverflowScene, {});
    return {scene: view.instance.scene!, title: view.instance.title!, backdrop: createBackdrop({name: 'g-os-coverflow-backdrop'})};
}
