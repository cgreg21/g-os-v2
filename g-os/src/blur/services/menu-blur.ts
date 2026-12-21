import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {removeBlurSurface, syncBlurSurface, cornersOf} from './blur-surface.ts';
import {StackLabelBlurService} from './stack-label-blur.ts';

type PopupActor = Clutter.Actor & {_delegate?: {box?: St.Widget}};
type MenuState = {
    content: St.Widget | null;
    signals: number[];
    mapped: number;
    destroyed: number;
};

const MENU_BLUR_EFFECT = 'g-os-menu-blur';

function menuContent(root: PopupActor): St.Widget | null {
    const content = root._delegate?.box;
    return content instanceof St.Widget && content.has_style_class_name('popup-menu-content') ? content : null;
}

/**
 * Blur behind popup menus. The blur is an effect on the menu's own content, as the panel does: the effect samples
 * what lies behind the content and is painted under it, so it follows the menu's animations without a backdrop
 * actor to position or restack. Only a translucent theme fill is blurred; G-OS never writes the menu's style, so
 * the theme stays the source of the fill.
 */
export class MenuBlurService {
    private roots = new Map<PopupActor, MenuState>();
    private added: number;
    private removed: number;
    private stackLabels: StackLabelBlurService;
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
        const state: MenuState = {
            content: null,
            signals: [],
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
        if (state.content !== content)
            this.release(state);
        if (!content)
            return;
        if (!state.content)
            this.attach(state, content);
        this.apply(state);
    }

    private attach(state: MenuState, content: St.Widget) {
        state.content = content;
        state.signals = [
            content.connect('style-changed', () => this.apply(state)),
            content.connect('destroy', () => this.release(state, true)),
        ];
    }

    private apply(state: MenuState) {
        const content = state.content;
        if (!content)
            return;
        // Read the node once the style of this frame is resolved; style-changed can arrive before the recompute.
        content.ensure_style();
        const node = content.get_theme_node();
        syncBlurSurface(content, {
            name: MENU_BLUR_EFFECT,
            node,
            enabled: this.settings.get_boolean('menu-blur'),
            blurRadius: this.settings.get_int('menu-blur-radius'),
            corners: cornersOf(node),
            fill: 'translucent',
        });
    }

    private release(state: MenuState, destroying = false) {
        const content = state.content;
        if (!content)
            return;
        state.content = null;
        if (!destroying) {
            for (const signal of state.signals)
                content.disconnect(signal);
            removeBlurSurface(content, MENU_BLUR_EFFECT);
        }
        state.signals = [];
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
        this.release(state, rootDestroying);
    }

    destroy() {
        if (this.destroyed)
            return;
        this.destroyed = true;
        this.stackLabels.destroy();
        for (const root of [...this.roots.keys()])
            this.unwatch(root);
        this.group.disconnect(this.added);
        this.group.disconnect(this.removed);
    }
}
