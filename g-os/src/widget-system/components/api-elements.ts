import type Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import type St from 'gi://St';
import {mountShellView} from 'gnome-extension-framework/ui';
import {ApiBox} from './api-box.ts';
import {ApiLabel} from './api-label.ts';
import {ApiIcon} from './api-icon.ts';
import {ApiEntry} from './api-entry.ts';

type Properties = Record<string, unknown>;

function mounted<T extends Clutter.Actor>(view: {view: {node: Clutter.Actor}}, properties: Properties = {}): T {
    const actor = view.view.node as T;
    for (const [name, value] of Object.entries(properties))
        (actor as any)[name] = value;
    return actor;
}

/** `vertical` (or `orientation`) lays the children in a column. */
export function apiBox({vertical, style_class: styleClass = '', ...properties}: Properties = {}): St.BoxLayout {
    const orientation = vertical === undefined ? 0 : vertical ? 1 : 0;
    return mounted(mountShellView(ApiBox, {styleClass, orientation}), properties);
}

export function apiLabel(text: string, properties: Properties = {}): St.Label {
    const label = mounted<St.Label>(mountShellView(ApiLabel, {text}), properties);
    label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
    return label;
}

export const apiIcon = (name: string, size = 24): St.Icon =>
    mounted(mountShellView(ApiIcon, {iconName: name.replace(/-symbolic$/, ''), size}));

/** One line by default; `multiline` wraps the text. */
export function apiEntry(hint: string, text = '', {multiline = false, ...properties}: Properties = {}): St.Entry {
    const entry = mounted<St.Entry>(mountShellView(ApiEntry, {hint, text}), properties);
    entry.clutter_text.set_single_line_mode(!multiline);
    entry.clutter_text.line_wrap = Boolean(multiline);
    if (multiline)
        entry.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
    return entry;
}
