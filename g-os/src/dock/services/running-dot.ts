import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import {customColorCss, parseCustomColor} from '../../common/services/custom-color.ts';

/**
 * Adds the running dot of a Shell app icon (`app-grid-running-dot`, drawn by the theme) at the foot of the stack of a
 * Dock button.
 */
export function addRunningDot(stack: St.Widget): St.Widget {
    const dot = new St.Widget({
        style_class: 'app-grid-running-dot',
        x_expand: true,
        y_expand: true,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.END,
        visible: false,
    });
    stack.add_child(dot);
    return dot;
}

/** The dots of a Dock button: `dot` is the dot itself or a row of dots. */
function runningDots(dot: St.Widget): St.Widget[] {
    const dots = dot.get_children() as St.Widget[];
    return dots.length ? dots : [dot];
}

/** The offset the theme gives a running dot. */
export function runningDotOffset(dot: St.Widget): number {
    return runningDots(dot)[0].get_theme_node().get_length('offset-y');
}

/** Gives the dots the colour chosen in the preferences; an empty or invalid one leaves the colour of the theme. */
export function colorRunningDot(dot: St.Widget, value: string): void {
    const color = parseCustomColor(value);
    for (const item of runningDots(dot))
        item.set_style(color ? `background-color: ${customColorCss(color)};` : null);
}

/** True while an application has a process, as Shell's own icons decide whether to show their dot. */
export function isAppRunning(app: Shell.App | null | undefined): boolean {
    return Boolean(app) && app!.state !== Shell.AppState.STOPPED;
}
