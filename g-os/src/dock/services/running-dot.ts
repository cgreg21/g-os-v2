import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';

/**
 * Adds the running dot of a Shell app icon (`app-grid-running-dot`, drawn by the theme) at the foot of a Dock button.
 * The dot is a sibling overlay: the button keeps its child, so code that reads `get_child()` is unaffected.
 */
export function addRunningDot(button: St.Button): St.Widget {
    const dot = new St.Widget({
        style_class: 'app-grid-running-dot',
        x_expand: true,
        y_expand: true,
        x_align: Clutter.ActorAlign.CENTER,
        y_align: Clutter.ActorAlign.END,
        visible: false,
    });
    button.add_child(dot);
    return dot;
}

/** True while an application has a process, as Shell's own icons decide whether to show their dot. */
export function isAppRunning(app: Shell.App | null | undefined): boolean {
    return Boolean(app) && app!.state !== Shell.AppState.STOPPED;
}
