import GLib from 'gi://GLib';
import { TaskScheduler, createGLibTaskSchedulerBackend } from 'gnome-extension-framework/runtime';

/** Creates a task scheduler backed by GNOME's GLib main loop. */
export function createGLibTaskScheduler(): TaskScheduler {
    return new TaskScheduler(createGLibTaskSchedulerBackend(GLib));
}
