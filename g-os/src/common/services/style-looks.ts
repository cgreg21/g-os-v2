import Clutter from 'gi://Clutter';
import St from 'gi://St';
import { settleChildStyles } from './child-styles.ts';

/** What changes in a widget: its classes, its inline style, or the states it gains (true) and loses (false). */
export interface Look {
    readonly classes?: string;
    readonly style?: string;
    readonly states?: Readonly<Record<string, boolean>>;
}

/** The look of a widget; undefined for the one it has, null to leave it out with all that is in it. */
export type LookOf = (widget: Clutter.Actor) => Look | null | undefined;

/**
 * Gives an empty style to the widgets that have none. For the Shell, these are two looks, and only the first one can be
 * found ahead. It costs nothing before the widgets are shown.
 */
export function emptyStyles(actor: Clutter.Actor): void {
    if (actor instanceof St.Widget && actor.style === null)
        actor.style = '';
    actor.get_children().forEach(emptyStyles);
}

/** What the Shell reads in a widget to find its style; without a style of its own, an actor passes on the one of its parent. */
interface Described {
    readonly own: { readonly type: any; readonly id: string; readonly classes: string; readonly states: string; readonly style: string } | null;
    readonly children: readonly Described[];
}

/**
 * Finds the styles that `root` and all that is in it will have with another look, without changing what is seen. The Shell
 * compares a widget with every rule of the theme the first time it has a look, for one or two milliseconds, then remembers
 * the result until the theme changes. One widget a step; they are all read at the first one, and may go away since.
 */
export function* findLook(root: St.Widget, lookOf: LookOf): Generator<void> {
    const parent = root.get_stage() ? root.get_theme_node().get_parent() : null;
    if (parent)
        for (const described of describe(root, lookOf))
            yield* find(described, parent);
}

function* find({ own, children }: Described, parent: St.ThemeNode): Generator<void> {
    let node = parent;
    if (own) {
        const context = St.ThemeContext.get_for_stage(global.stage as Clutter.Stage);
        node = context.intern_node(St.ThemeNode.new(context, parent, parent.get_theme(), own.type, own.id, own.classes, own.states, own.style));
        // It reads the rules when it is asked for something.
        node.get_font();
        node.get_foreground_color();
        node.get_background_color();
        yield;
    }
    for (const child of children)
        yield* find(child, node);
}

function describe(actor: Clutter.Actor, lookOf: LookOf, places: Look['states'] = {}): Described[] {
    const look = lookOf(actor);
    if (look === null)
        return [];
    const all = actor.get_children();
    const mayChange = all.some(child => !child.visible);
    const children = all.flatMap(child => {
        const found = describe(child, lookOf);
        if (!mayChange || !(child instanceof St.Widget))
            return found;
        // Shown in place of the others, a hidden widget becomes the first; shown again, the first one is not at once.
        if (!child.visible)
            settleChildStyles(child);
        const first = child.has_style_pseudo_class('first-child');
        return first === child.visible ? [...found, ...describe(child, lookOf, { 'first-child': !first })] : found;
    });
    return [{ own: actor instanceof St.Widget ? describeWidget(actor, look ?? {}, places) : null, children }];
}

function describeWidget(widget: St.Widget, look: Look, places: Look['states']): Described['own'] {
    // Made since the others: a few widgets, at the end of the tree.
    widget.style ??= '';
    const changed = { ...places, ...look.states };
    const kept = (widget.get_style_pseudo_class() ?? '').split(' ').filter(state => state && !(state in changed));
    return {
        type: (widget.constructor as any).$gtype,
        // `name` is something else for an icon of the Shell.
        id: widget.get_name()!,
        classes: look.classes ?? widget.style_class,
        // As the Shell writes them: the order counts, and the direction of the text comes last.
        states: [...kept, ...Object.keys(changed).filter(state => changed[state]),
            widget.get_text_direction() === Clutter.TextDirection.RTL ? 'rtl' : 'ltr'].join(' '),
        style: look.style ?? widget.style,
    };
}
