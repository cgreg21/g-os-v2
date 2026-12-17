import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {roundedBackdropClass} from 'gnome-extension-framework/ui';
import {StackLabelBlurService} from './stack-label-blur.ts';
import {createBackdrop} from '../components/backdrop.ts';

type PopupActor = Clutter.Actor & {_delegate?: {box?: St.Widget}};
type PopupState = {mapped: number; destroyed: number; content: St.Widget | null};
type ContentState = {
    root: PopupActor;
    backdrop: St.Widget;
    effect: any;
    signals: number[];
    rootSignals: number[];
    original: string | null;
    applied: string | null;
    updating: boolean;
    warned: boolean;
};

export class MenuBlurService {
    private roots = new Map<PopupActor, PopupState>();
    private contents = new Map<St.Widget, ContentState>();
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
        const enabled = this.settings.get_boolean('menu-blur') && Main.sessionMode.currentMode === 'user';
        if (!enabled) {
            for (const root of [...this.roots.keys()])
                this.unwatch(root);
            return;
        }
        for (const child of this.group.get_children())
            this.watch(child as PopupActor);
        for (const root of this.roots.keys())
            this.update(root);
    }

    private watch(root: PopupActor) {
        if (this.roots.has(root) || !this.settings.get_boolean('menu-blur') ||
            Main.sessionMode.currentMode !== 'user')
            return;
        const content = root._delegate?.box;
        if (!(content instanceof St.Widget) || !content.has_style_class_name('popup-menu-content'))
            return;
        const state: PopupState = {
            mapped: root.connect('notify::mapped', () => this.update(root)),
            destroyed: root.connect('destroy', () => this.unwatch(root)),
            content: null,
        };
        this.roots.set(root, state);
        this.update(root);
    }

    private update(root: PopupActor) {
        const state = this.roots.get(root);
        if (!state)
            return;
        if (!root.mapped) {
            if (state.content)
                this.detach(state.content);
            state.content = null;
            return;
        }
        const content = root._delegate?.box;
        if (!(content instanceof St.Widget) || !content.has_style_class_name('popup-menu-content'))
            return;
        if (state.content && state.content !== content)
            this.detach(state.content);
        state.content = content;
        if (!this.contents.has(content))
            this.attach(root, content);
        const entry = this.contents.get(content);
        if (entry) {
            entry.effect.blurRadius = this.settings.get_int('menu-blur-radius');
            entry.effect.queue_repaint();
        }
    }

    private attach(root: PopupActor, content: St.Widget) {
        const effect = new (roundedBackdropClass())();
        const backdrop = createBackdrop();
        const state: ContentState = {
            root, backdrop, effect, signals: [], rootSignals: [],
            original: content.get_style(), applied: null,
            updating: false, warned: false,
        };
        this.contents.set(content, state);
        this.group.insert_child_below(backdrop, root);
        backdrop.add_effect_with_name('g-os-menu-blur', effect);
        state.signals = [
            content.connect('style-changed', () => this.updateAppearance(content)),
            content.connect('destroy', () => this.detach(content, true)),
            content.connect('notify::allocation', () => this.updateGeometry(content)),
            content.connect('notify::opacity', () => this.updateGeometry(content)),
        ];
        for (const property of ['allocation', 'opacity', 'translation-x', 'translation-y', 'scale-x', 'scale-y'])
            state.rootSignals.push(root.connect(`notify::${property}`, () => this.updateGeometry(content)));
        this.updateAppearance(content);
        this.updateGeometry(content);
    }

    private updateGeometry(content: St.Widget) {
        const state = this.contents.get(content);
        if (!state)
            return;
        const [x, y] = content.get_transformed_position();
        const [width, height] = content.get_transformed_size();
        const [ok, left, top] = this.group.transform_stage_point(x, y);
        const [endOk, right, bottom] = this.group.transform_stage_point(x + width, y + height);
        if (!ok || !endOk || width <= 0 || height <= 0) {
            state.backdrop.hide();
            return;
        }
        state.backdrop.set_position(left, top);
        state.backdrop.set_size(right - left, bottom - top);
        state.backdrop.set_opacity(content.get_paint_opacity());
        state.backdrop.show();
    }

    private updateAppearance(content: St.Widget) {
        const state = this.contents.get(content);
        if (!state || state.updating)
            return;
        state.updating = true;
        try {
            const current = content.get_style();
            if (current !== state.applied)
                state.original = current;
            if (current === state.applied)
                content.set_style(state.original);
            const node = content.get_theme_node();
            const [gradient] = node.get_background_gradient();
            const supported = gradient === St.GradientType.NONE && !node.get_background_image();
            const color = node.get_background_color();
            state.effect.enabled = supported && color.alpha > 0;
            state.effect.cornerRadii = [
                node.get_border_radius(St.Corner.TOPLEFT), node.get_border_radius(St.Corner.TOPRIGHT),
                node.get_border_radius(St.Corner.BOTTOMLEFT), node.get_border_radius(St.Corner.BOTTOMRIGHT),
            ];
            if (!supported && !state.warned) {
                state.warned = true;
                console.warn('G-OS menu blur: background image or gradient is not supported');
            }
            const alpha = Math.min(color.alpha / 255, 0.72);
            const prefix = state.original?.trim()
                ? `${state.original}${state.original.trimEnd().endsWith(';') ? '' : ';'}`
                : '';
            const style = supported && color.alpha > 0
                ? `${prefix} background-color: rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha});`
                : state.original;
            state.applied = style;
            if (content.get_style() !== style)
                content.set_style(style);
            state.effect.queue_repaint();
        } finally {
            state.updating = false;
        }
    }

    private detach(content: St.Widget, destroying = false) {
        const state = this.contents.get(content);
        if (!state)
            return;
        this.contents.delete(content);
        for (const signal of state.signals)
            content.disconnect(signal);
        if (!destroying) {
            if (content.get_style() === state.applied)
                content.set_style(state.original);
        }
        for (const signal of state.rootSignals)
            state.root.disconnect(signal);
        state.backdrop.destroy();
    }

    private unwatch(root: PopupActor) {
        const state = this.roots.get(root);
        if (!state)
            return;
        this.roots.delete(root);
        root.disconnect(state.mapped);
        root.disconnect(state.destroyed);
        if (state.content)
            this.detach(state.content);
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
