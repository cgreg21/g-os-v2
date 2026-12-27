import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { createTaskScheduler } from 'gnome-extension-framework/ui';

/** The longest time taken from a frame, in µs. */
const SLICE = 4000;
/** Without an input for this long, nothing is moving under the pointer, in ms. */
const QUIET = 300;
/** Time left to what moves, in ms. */
const RETRY = 500;

/** Whether the user is moving the pointer, typing, dragging something or in a menu: that comes first. */
export function isUserBusy(): boolean {
    return Main.modalCount > 0 || global.backend.get_core_idle_monitor().get_idletime() < QUIET;
}

/** Does `work` step by step after `delay` ms, a few milliseconds at a time, while the user does nothing. */
export function workWhileIdle(tasks: ReturnType<typeof createTaskScheduler>, key: string, delay: number, work: () => Iterator<unknown>): void {
    let steps: Iterator<unknown> | null = null;
    const advance = () => {
        if (isUserBusy()) {
            tasks.timeout(key, RETRY, advance);
            return;
        }
        steps ??= work();
        const end = GLib.get_monotonic_time() + SLICE;
        while (GLib.get_monotonic_time() < end) {
            if (steps.next().done)
                return;
        }
        tasks.idle(key, advance);
    };
    tasks.timeout(key, delay, advance);
}
