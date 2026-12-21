import type Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {watchStackLabels, type StackLabel} from '../../dock/services/stack-label-registry.ts';
import {cornersOf, removeBlurSurface, syncBlurSurface} from './blur-surface.ts';

type Settings = {get_boolean(key: string): boolean; get_int(key: string): number};
type State = {signals: [Clutter.Actor, number][]; applying: boolean};

const STACK_LABEL_BLUR_EFFECT = 'g-os-stack-label-blur';

/**
 * Blur behind the names of the items fanned out from a folder. Same mechanism as the menus: an effect on the label
 * itself, painted under its translucent fill. A label is blurred only when its popup is transparent (a coloured popup
 * already gets the whole-menu blur) and when the theme gives its fill a translucent colour.
 */
export class StackLabelBlurService {
    private entries = new Map<StackLabel, State>();
    private unsubscribe: () => void;
    private destroyed = false;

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

    private transparentPopup(entry: StackLabel): boolean {
        const content = this.popupContent(entry);
        if (!content)
            return false;
        content.ensure_style();
        const node = content.get_theme_node();
        const [gradient] = node.get_background_gradient();
        return node.get_background_color().alpha === 0 &&
            gradient === St.GradientType.NONE && !node.get_background_image();
    }

    private watch(entry: StackLabel) {
        const state: State = {signals: [], applying: false};
        this.entries.set(entry, state);
        const update = () => this.update(entry);
        state.signals = [
            [entry.item, entry.item.connect('notify::hover', update)],
            [entry.root, entry.root.connect('notify::mapped', update)],
            [entry.root, entry.root.connect('notify::parent', update)],
            [entry.root, entry.root.connect('destroy', () => this.unwatch(entry, true))],
            [entry.label, entry.label.connect('notify::mapped', update)],
            [entry.label, entry.label.connect('style-changed', update)],
        ];
        const content = this.popupContent(entry);
        if (content) {
            state.signals.push([content, content.connect('style-changed', update)]);
            state.signals.push([content, content.connect('destroy', () => this.unwatch(entry, true))]);
        }
        this.update(entry);
    }

    private update(entry: StackLabel) {
        const state = this.entries.get(entry);
        // ensure_style emits style-changed synchronously: a call made while updating must not update again.
        if (!state || state.applying)
            return;
        state.applying = true;
        try {
            this.apply(entry);
        } finally {
            state.applying = false;
        }
    }

    private apply(entry: StackLabel) {
        const {root, label} = entry;
        const wanted = this.settings.get_boolean('menu-blur') && Main.sessionMode.currentMode === 'user' &&
            root.mapped && label.mapped && root.get_parent() === this.group && this.transparentPopup(entry);
        // Nothing to switch off: do not create the effect of a label that never had one.
        if (!wanted && !label.get_effect(STACK_LABEL_BLUR_EFFECT))
            return;
        label.ensure_style();
        const node = label.get_theme_node();
        syncBlurSurface(label, {
            name: STACK_LABEL_BLUR_EFFECT,
            node,
            enabled: wanted,
            blurRadius: this.settings.get_int('menu-blur-radius'),
            corners: cornersOf(node),
            fill: 'translucent',
        });
    }

    private unwatch(entry: StackLabel, destroying = false) {
        const state = this.entries.get(entry);
        if (!state)
            return;
        this.entries.delete(entry);
        for (const [actor, signal] of state.signals) {
            // An actor being torn down may already have dropped its handlers.
            try {
                actor.disconnect(signal);
            } catch {
                // Nothing left to disconnect.
            }
        }
        // A destroying label or popup must not be touched: its effect goes with it.
        if (!destroying)
            removeBlurSurface(entry.label, STACK_LABEL_BLUR_EFFECT);
    }

    destroy() {
        this.destroyed = true;
        this.unsubscribe();
        for (const entry of [...this.entries.keys()])
            this.unwatch(entry);
    }
}
