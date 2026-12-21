import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {cornersOf, syncBlurSurface} from './blur-surface.ts';
import {StackLabelBlurService} from './stack-label-blur.ts';
import {createBackdrop} from '../components/backdrop.ts';

type PopupActor = Clutter.Actor & {_delegate?: {box?: St.Widget}};
type Signal = [Clutter.Actor, number];
type ContentState = {
    root: PopupActor;
    content: St.Widget;
    backdrop: St.Widget;
    signals: Signal[];
    rootSignals: Signal[];
    /** True while apply runs: ensure_style emits style-changed synchronously, which would call apply again. */
    applying: boolean;
};
type RootState = {
    mapped: number;
    destroyed: number;
    content: ContentState | null;
};

const MENU_BLUR_EFFECT = 'g-os-menu-blur';
const ROOT_PROPERTIES = ['allocation', 'opacity', 'translation-x', 'translation-y', 'scale-x', 'scale-y'];

function menuContent(root: PopupActor): St.Widget | null {
    const content = root._delegate?.box;
    return content instanceof St.Widget && content.has_style_class_name('popup-menu-content') ? content : null;
}

/**
 * Blur behind popup menus. The blur is a backdrop actor placed in the stage just below each menu, so it is painted
 * with the stage and not inside the menu. That matters: an effect on the menu's own content was refused whenever the
 * menu was painted into an offscreen buffer (the stage view did not match), and no blur was drawn. The backdrop is
 * kept on the menu's rectangle every frame, and only a translucent theme fill is blurred. G-OS never writes the
 * menu's style: the theme stays the source of the fill.
 */
export class MenuBlurService {
    private roots = new Map<PopupActor, RootState>();
    private added: number;
    private removed: number;
    private stackLabels: StackLabelBlurService;
    private frame = 0;
    private destroyed = false;

    constructor(private group: Clutter.Actor, private settings: {get_boolean(key: string): boolean; get_int(key: string): number}) {
        this.stackLabels = new StackLabelBlurService(group, settings);
        this.added = group.connect('child-added', (_group, child) => this.watch(child as PopupActor));
        this.removed = group.connect('child-removed', (_group, child) => this.unwatch(child as PopupActor));
        this.sync();
    }

    sync() {
        if (this.destroyed)
            return;
        this.stackLabels.sync();
        if (!this.enabled()) {
            for (const root of [...this.roots.keys()])
                this.unwatch(root);
            return;
        }
        for (const child of this.group.get_children())
            this.watch(child as PopupActor);
        for (const root of this.roots.keys())
            this.update(root);
    }

    private enabled(): boolean {
        return this.settings.get_boolean('menu-blur') && Main.sessionMode.currentMode === 'user';
    }

    private watch(root: PopupActor) {
        if (this.roots.has(root) || !this.enabled() || !menuContent(root))
            return;
        const state: RootState = {
            content: null,
            mapped: root.connect('notify::mapped', () => this.update(root)),
            destroyed: root.connect('destroy', () => this.unwatch(root, true)),
        };
        this.roots.set(root, state);
        this.update(root);
    }

    private update(root: PopupActor) {
        const state = this.roots.get(root);
        if (!state)
            return;
        const content = root.mapped && this.enabled() ? menuContent(root) : null;
        if (state.content && state.content.content !== content)
            this.detach(state);
        if (!content)
            return;
        if (!state.content)
            this.attach(root, state, content);
        this.apply(state.content!);
    }

    private attach(root: PopupActor, state: RootState, content: St.Widget) {
        const backdrop = createBackdrop();
        const contentState: ContentState = {root, content, backdrop, signals: [], rootSignals: [], applying: false};
        state.content = contentState;
        this.group.insert_child_below(backdrop, root);
        contentState.signals = [
            [content, content.connect('style-changed', () => this.apply(contentState))],
            [content, content.connect('destroy', () => this.detach(state))],
            [content, content.connect('notify::allocation', () => this.geometry(contentState))],
            [content, content.connect('notify::opacity', () => this.geometry(contentState))],
        ];
        for (const property of ROOT_PROPERTIES)
            contentState.rootSignals.push([root, root.connect(`notify::${property}`, () => this.geometry(contentState))]);
        this.ensureFrame();
    }

    private apply(state: ContentState) {
        if (state.applying)
            return;
        const {content, backdrop} = state;
        state.applying = true;
        try {
            // Read the node once this frame's style is resolved; style-changed can arrive before the recompute.
            content.ensure_style();
            const node = content.get_theme_node();
            syncBlurSurface(backdrop, {
                name: MENU_BLUR_EFFECT,
                node,
                enabled: this.settings.get_boolean('menu-blur'),
                blurRadius: this.settings.get_int('menu-blur-radius'),
                corners: cornersOf(node),
                fill: 'translucent',
            });
            this.geometry(state);
        } finally {
            state.applying = false;
        }
    }

    /** Keeps the backdrop on the menu's rectangle. Each actor is changed only when its value differs, so an idle menu does not redraw. */
    private geometry(state: ContentState) {
        const {content, backdrop, root} = state;
        const effect = backdrop.get_effect(MENU_BLUR_EFFECT) as {enabled?: boolean} | null;
        if (this.destroyed || !effect?.enabled || !content.mapped || !root.mapped) {
            backdrop.hide();
            return;
        }
        const [x, y] = content.get_transformed_position();
        const [width, height] = content.get_transformed_size();
        const [ok, left, top] = this.group.transform_stage_point(x, y);
        const [endOk, right, bottom] = this.group.transform_stage_point(x + width, y + height);
        if (!ok || !endOk || width <= 0 || height <= 0) {
            backdrop.hide();
            return;
        }
        const opacity = content.get_paint_opacity();
        const [bx, by] = backdrop.get_position();
        const [bw, bh] = backdrop.get_size();
        if (bx !== left || by !== top)
            backdrop.set_position(left, top);
        if (bw !== right - left || bh !== bottom - top)
            backdrop.set_size(right - left, bottom - top);
        if (backdrop.get_opacity() !== opacity)
            backdrop.set_opacity(opacity);
        if (!backdrop.visible)
            backdrop.show();
    }

    private ensureFrame() {
        if (this.frame)
            return;
        this.frame = global.stage.connect('before-paint', () => {
            for (const root of this.roots.values())
                if (root.content)
                    this.geometry(root.content);
        });
    }

    private releaseFrame() {
        if (!this.frame || [...this.roots.values()].some(root => root.content))
            return;
        global.stage.disconnect(this.frame);
        this.frame = 0;
    }

    /** Removes the backdrop of a menu and its handlers. A handler of a torn-down actor may already be gone: that is fine. */
    private detach(state: RootState) {
        const contentState = state.content;
        if (!contentState)
            return;
        state.content = null;
        for (const [actor, signal] of [...contentState.signals, ...contentState.rootSignals]) {
            try {
                actor.disconnect(signal);
            } catch {
                // The actor is already being torn down.
            }
        }
        contentState.backdrop.destroy();
        this.releaseFrame();
    }

    private unwatch(root: PopupActor, rootDestroying = false) {
        const state = this.roots.get(root);
        if (!state)
            return;
        this.roots.delete(root);
        if (!rootDestroying) {
            root.disconnect(state.mapped);
            root.disconnect(state.destroyed);
        }
        this.detach(state);
    }

    destroy() {
        if (this.destroyed)
            return;
        this.destroyed = true;
        this.stackLabels.destroy();
        for (const root of [...this.roots.keys()])
            this.unwatch(root);
        if (this.frame) {
            global.stage.disconnect(this.frame);
            this.frame = 0;
        }
        this.group.disconnect(this.added);
        this.group.disconnect(this.removed);
    }
}
