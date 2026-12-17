import Clutter from 'gi://Clutter';
import Graphene from 'gi://Graphene';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {roundedBackdropClass} from 'gnome-extension-framework/ui';
import {watchStackLabels, type StackLabel} from '../../dock/services/stack-label-registry.ts';
import {createBackdrop} from '../components/backdrop.ts';

type Settings = {get_boolean(key: string): boolean; get_int(key: string): number};
type State = {
    signals: [Clutter.Actor, number][];
    backdrop: St.Widget | null;
    effect: any | null;
    original: string | null;
    applied: string | null;
    updating: boolean;
    active: boolean;
    radii: [number, number, number, number];
    geometry: number[] | null;
    warned: boolean;
};
type Rect = {x: number; y: number; width: number; height: number; sx: number; sy: number};

// Reject rotations, reflections and perspective: RoundedBackdrop samples an axis-aligned rectangle.
function rectangle(actor: Clutter.Actor, x = 0, y = 0, width = actor.width, height = actor.height): Rect | null {
    const point = (px: number, py: number) => actor.apply_transform_to_point(new Graphene.Point3D({x: px, y: py, z: 0}));
    const a = point(x, y), b = point(x + width, y), c = point(x, y + height), d = point(x + width, y + height);
    if (![a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y].every(Number.isFinite) ||
        [a.z, b.z, c.z, d.z].some(z => Math.abs(z) > 0.01) ||
        width <= 0 || height <= 0 || b.x <= a.x || c.y <= a.y ||
        Math.abs(b.y - a.y) > 0.01 || Math.abs(c.x - a.x) > 0.01 ||
        Math.abs(d.x - b.x) > 0.01 || Math.abs(d.y - c.y) > 0.01)
        return null;
    return {x: a.x, y: a.y, width: b.x - a.x, height: c.y - a.y,
        sx: (b.x - a.x) / width, sy: (c.y - a.y) / height};
}

export class StackLabelBlurService {
    private entries = new Map<StackLabel, State>();
    private unsubscribe: () => void;
    private destroyed = false;
    private frame = 0;

    constructor(private group: Clutter.Actor, private settings: Settings) {
        this.unsubscribe = watchStackLabels((entry, added) => {
            if (added)
                this.watch(entry);
            else
                this.unwatch(entry, true);
        });
    }

    sync() {
        if (this.destroyed)
            return;
        for (const entry of this.entries.keys())
            this.update(entry);
    }

    private popupContent({root}: StackLabel): St.Widget | null {
        const content = (root as Clutter.Actor & {_delegate?: {box?: St.Widget}})._delegate?.box;
        return content instanceof St.Widget ? content : null;
    }

    private transparentPopup(entry: StackLabel) {
        const content = this.popupContent(entry);
        if (!content)
            return false;
        const node = content.get_theme_node();
        const [gradient] = node.get_background_gradient();
        // Colored popups retain the existing whole-menu blur; never add a second pass for labels.
        return node.get_background_color().alpha === 0 &&
            gradient === St.GradientType.NONE && !node.get_background_image();
    }

    private watch(entry: StackLabel) {
        const state: State = {signals: [], backdrop: null, effect: null,
            original: null, applied: null, updating: false, active: false, radii: [0, 0, 0, 0], geometry: null, warned: false};
        this.entries.set(entry, state);
        const update = () => this.update(entry);
        state.signals = [
            [entry.item, entry.item.connect('notify::hover', update)],
            [entry.root, entry.root.connect('notify::mapped', update)],
            [entry.root, entry.root.connect('notify::parent', update)],
            [entry.label, entry.label.connect('notify::mapped', update)],
            [entry.label, entry.label.connect('style-changed', update)],
        ];
        const content = this.popupContent(entry);
        if (content) {
            state.signals.push([content, content.connect('style-changed', update)]);
            state.signals.push([content, content.connect('destroy', () => this.unwatch(entry))]);
        }
        state.signals.push([entry.root, entry.root.connect('destroy', () => this.unwatch(entry))]);
        this.update(entry);
    }

    private update(entry: StackLabel) {
        const state = this.entries.get(entry);
        if (!state || state.updating)
            return;
        const {root, label} = entry;
        if (!this.settings.get_boolean('menu-blur') || Main.sessionMode.currentMode !== 'user' ||
            !root.mapped || !label.mapped || root.get_parent() !== this.group ||
            !this.transparentPopup(entry)) {
            this.detach(entry, state);
            return;
        }
        state.updating = true;
        try {
            const current = label.get_style();
            if (current !== state.applied)
                state.original = current;
            if (state.active && current === state.applied)
                label.set_style(state.original);
            const node = label.get_theme_node();
            const color = node.get_background_color();
            const [gradient] = node.get_background_gradient();
            if (color.alpha === 0) {
                this.detach(entry, state);
                return;
            }
            if (gradient !== St.GradientType.NONE || node.get_background_image()) {
                if (!state.warned) {
                    state.warned = true;
                    console.warn('G-OS stack label blur: background image or gradient is not supported');
                }
                this.detach(entry, state);
                return;
            }
            state.radii = [
                node.get_border_radius(St.Corner.TOPLEFT), node.get_border_radius(St.Corner.TOPRIGHT),
                node.get_border_radius(St.Corner.BOTTOMLEFT), node.get_border_radius(St.Corner.BOTTOMRIGHT),
            ];
            const prefix = state.original?.trim()
                ? `${state.original}${state.original.trimEnd().endsWith(';') ? '' : ';'}` : '';
            state.applied = `${prefix} background-color: rgba(${color.red}, ${color.green}, ${color.blue}, ${Math.min(color.alpha / 255, 0.72)});`;
            label.set_style(state.applied);
            state.active = true;
            if (!this.frame)
                this.frame = global.stage.connect('before-paint', () => {
                    for (const [candidate, candidateState] of this.entries)
                        if (candidateState.active)
                            this.geometry(candidate, candidateState);
                });
            if (state.effect) {
                state.effect.blurRadius = this.settings.get_int('menu-blur-radius');
                state.effect.cornerRadii = state.radii;
                state.effect.queue_repaint();
            }
            this.geometry(entry, state);
        } finally {
            state.updating = false;
        }
    }

    private geometry({root, label}: StackLabel, state: State) {
        const hide = () => state.backdrop?.hide();
        if (!root.mapped || !label.mapped || root.get_parent() !== this.group)
            return hide();
        const bounds = rectangle(label);
        const group = rectangle(this.group);
        if (!bounds || !group)
            return hide();
        let left = bounds.x, top = bounds.y;
        let right = left + bounds.width, bottom = top + bounds.height;
        const intersect = (clip: Rect | null) => {
            if (!clip)
                return false;
            left = Math.max(left, clip.x);
            top = Math.max(top, clip.y);
            right = Math.min(right, clip.x + clip.width);
            bottom = Math.min(bottom, clip.y + clip.height);
            return right > left && bottom > top;
        };
        let insideRoot = false;
        for (let actor: Clutter.Actor | null = label; actor && actor !== this.group; actor = actor.get_parent()) {
            insideRoot ||= actor === root;
            if (!actor.mapped || !rectangle(actor))
                return hide();
            if (actor.has_clip && !intersect(rectangle(actor, ...actor.get_clip())))
                return hide();
            if (actor.clip_to_allocation && !intersect(rectangle(actor)))
                return hide();
            // StViewport's transform scrolls its children, not its stationary clipping rectangle.
            if (actor instanceof St.Viewport && actor.clip_to_view && (actor.hadjustment || actor.vadjustment)) {
                const box = actor.get_theme_node().get_content_box(new Clutter.ActorBox({
                    x1: 0, y1: 0, x2: actor.width, y2: actor.height,
                }));
                const h = actor.hadjustment;
                const scrollX = h ? Math.trunc(actor.get_text_direction() === Clutter.TextDirection.RTL
                    ? h.upper - h.page_size - h.value : h.value) : 0;
                const scrollY = actor.vadjustment ? Math.trunc(actor.vadjustment.value) : 0;
                if (!intersect(rectangle(actor, box.x1 + scrollX, box.y1 + scrollY,
                    box.x2 - box.x1, box.y2 - box.y1)))
                    return hide();
            }
        }
        if (!insideRoot)
            return hide();
        if (!state.backdrop) {
            state.backdrop = createBackdrop({visible: false});
            state.effect = new (roundedBackdropClass())();
            state.effect.blurRadius = this.settings.get_int('menu-blur-radius');
            state.effect.cornerRadii = state.radii;
            state.backdrop.add_effect_with_name('g-os-stack-label-blur', state.effect);
            this.group.insert_child_below(state.backdrop, root);
        }
        const backdrop = state.backdrop;
        // Keep the full label geometry (and its corner mask); crop, never resize, at viewport edges.
        const geometry = [
            (bounds.x - group.x) / group.sx, (bounds.y - group.y) / group.sy,
            label.width, label.height, bounds.sx / group.sx, bounds.sy / group.sy,
            (left - bounds.x) / bounds.sx, (top - bounds.y) / bounds.sy,
            (right - left) / bounds.sx, (bottom - top) / bounds.sy,
            Math.round(255 * label.get_paint_opacity() / Math.max(1, this.group.get_paint_opacity())),
        ];
        // Avoid scheduling another frame merely by setting an unchanged clip during painting.
        if (!state.geometry || geometry.some((value, index) => value !== state.geometry![index])) {
            const [x, y, width, height, sx, sy, clipX, clipY, clipWidth, clipHeight, opacity] = geometry;
            backdrop.set_position(x, y);
            backdrop.set_size(width, height);
            backdrop.set_scale(sx, sy);
            backdrop.set_clip(clipX, clipY, clipWidth, clipHeight);
            backdrop.set_opacity(opacity);
            state.geometry = geometry;
        }
        backdrop.show();
    }

    private detach(entry: StackLabel, state: State, destroying = false) {
        state.active = false;
        if (this.frame && ![...this.entries.values()].some(candidate => candidate.active)) {
            global.stage.disconnect(this.frame);
            this.frame = 0;
        }
        state.backdrop?.destroy();
        state.backdrop = null;
        state.effect = null;
        state.geometry = null;
        const updating = state.updating;
        state.updating = true;
        try {
            if (!destroying && entry.label.get_style() === state.applied)
                entry.label.set_style(state.original);
            state.applied = null;
        } finally {
            state.updating = updating;
        }
    }

    private unwatch(entry: StackLabel, destroying = false) {
        const state = this.entries.get(entry);
        if (!state)
            return;
        this.entries.delete(entry);
        for (const [actor, signal] of state.signals)
            actor.disconnect(signal);
        this.detach(entry, state, destroying);
    }

    destroy() {
        this.destroyed = true;
        this.unsubscribe();
        for (const entry of this.entries.keys())
            this.unwatch(entry);
    }
}
