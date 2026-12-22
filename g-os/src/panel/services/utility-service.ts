import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { errorMessage as message } from 'gnome-extension-framework/runtime';
import {createGLibTaskScheduler} from '../../core/services/glib-task-scheduler.ts';

export type TimerPhase = 'work' | 'break' | null;
type Listener = () => void;

const SESSION_BUS = 'org.gnome.SessionManager';
const SESSION_PATH = '/org/gnome/SessionManager';
const SESSION_INTERFACE = 'org.gnome.SessionManager';
// Inhibit suspend (4) and idle (8), not logout or user switching.
const INHIBIT_FLAGS = 4 | 8;

/** Session-owned state; screen cleanup must unsubscribe, not destroy this service. */
export class UtilityIndicatorService {
    private readonly notify: (title: string, body: string) => void;
    private readonly notifyError: (title: string, body: string) => void;
    private listeners = new Set<Listener>();
    private disposed = false;
    private inhibitGeneration = 0;
    private cookie: number | null = null;
    private readonly tasks = createGLibTaskScheduler();
    private inhibitPending = false;
    private inhibitMinutes = 0;
    private deadline = 0;
    private remaining = 0;
    private phase: TimerPhase = null;
    private nextPhase: TimerPhase = null;
    private timerDuration = 0;
    private timerFinished = false;

    constructor({notify, notifyError}: {
        notify: (title: string, body: string) => void;
        notifyError: (title: string, body: string) => void;
    }) {
        this.notify = notify;
        this.notifyError = notifyError;
    }

    subscribe(callback: Listener): () => void {
        if (this.disposed)
            return () => {};
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    reportError(title: string, body: string): void {
        if (!this.disposed)
            this.notifyError(title, body);
    }

    private changed(): void {
        for (const listener of [...this.listeners])
            listener();
    }

    get caffeine() {
        return {active: this.cookie !== null, pending: this.inhibitPending, minutes: this.inhibitMinutes};
    }

    private uninhibit(cookie: number): void {
        const failed = (error: unknown) => {
            const body = `Impossible de libérer l’inhibiteur : ${message(error)}`;
            if (this.disposed)
                console.error(`G-OS Anti-veille : ${body}`);
            else
                this.notifyError('Anti-veille', body);
        };
        try {
            Gio.DBus.session.call(SESSION_BUS, SESSION_PATH, SESSION_INTERFACE, 'Uninhibit',
                new GLib.Variant('(u)', [cookie]), null, Gio.DBusCallFlags.NONE, -1, null,
                (connection, result) => {
                    try {
                        connection!.call_finish(result);
                    } catch (error) {
                        failed(error);
                    }
                });
        } catch (error) {
            failed(error);
        }
    }

    /** Zero releases inhibition; invalid or unsupported durations throw RangeError. */
    setCaffeine(minutes: number): void {
        if (this.disposed)
            return;
        if (!Number.isFinite(minutes) || minutes < 0 || minutes * 60 > 0xffff_ffff)
            throw new RangeError('La durée de l’anti-veille doit être finie, positive ou nulle et prise en charge.');
        const generation = ++this.inhibitGeneration;
        this.tasks.cancel('inhibit');
        if (this.cookie !== null)
            this.uninhibit(this.cookie);
        this.cookie = null;
        this.inhibitPending = minutes > 0;
        this.inhibitMinutes = 0;
        this.changed();
        if (!(minutes > 0))
            return;
        try {
            Gio.DBus.session.call(SESSION_BUS, SESSION_PATH, SESSION_INTERFACE, 'Inhibit',
                new GLib.Variant('(susu)', ['G-OS', 0, 'Maintenir la session éveillée', INHIBIT_FLAGS]),
                null, Gio.DBusCallFlags.NONE, -1, null, (connection, result) => {
                    let cookie: number;
                    try {
                        const unpacked = connection!.call_finish(result).deep_unpack();
                        const value = Array.isArray(unpacked) ? unpacked[0] : undefined;
                        if (!Number.isInteger(value) || value < 0 || value > 0xffff_ffff)
                            throw new Error('Identifiant d’inhibiteur invalide.');
                        cookie = value;
                    } catch (error) {
                        if (!this.disposed && generation === this.inhibitGeneration) {
                            this.inhibitPending = false;
                            this.notifyError('Anti-veille', `Impossible d’empêcher la mise en veille : ${message(error)}`);
                            this.changed();
                        }
                        return;
                    }
                    if (this.disposed || generation !== this.inhibitGeneration) {
                        this.uninhibit(cookie);
                        return;
                    }
                    this.cookie = cookie;
                    this.inhibitPending = false;
                    this.inhibitMinutes = minutes;
                    this.tasks.timeout('inhibit', Math.ceil(minutes * 60) * 1000, () => this.setCaffeine(0));
                    this.changed();
                });
        } catch (error) {
            if (generation === this.inhibitGeneration) {
                this.inhibitPending = false;
                this.notifyError('Anti-veille', `Impossible d’empêcher la mise en veille : ${message(error)}`);
                this.changed();
            }
        }
    }

    get timer() {
        const seconds = this.deadline
            ? Math.max(0, Math.ceil((this.deadline - GLib.get_monotonic_time()) / 1_000_000))
            : Math.max(0, Math.ceil(this.remaining / 1_000_000));
        return {seconds, running: this.deadline !== 0, paused: !this.deadline && this.remaining > 0,
            phase: this.phase, nextPhase: this.nextPhase};
    }

    get widgetTimer() {
        return {...this.timer, durationSeconds: this.timerDuration, finished: this.timerFinished};
    }

    private scheduleTimer(): void {
        this.tasks.interval('timer', 1000, () => {
            if (GLib.get_monotonic_time() >= this.deadline)
                this.completeTimer();
            else
                this.changed();
        });
    }

    private completeTimer(): void {
        this.tasks.cancel('timer');
        const phase = this.phase;
        this.deadline = 0;
        this.remaining = 0;
        this.phase = null;
        this.nextPhase = phase === 'work' ? 'break' : phase === 'break' ? 'work' : null;
        this.timerFinished = true;
        this.notify('Minuteur terminé', phase === 'work' ? 'Session de travail terminée. Faites une pause.' :
            phase === 'break' ? 'Pause terminée.' : 'Votre compte à rebours est terminé.');
        this.changed();
    }

    /** Starts a finite positive countdown; invalid or unsupported durations throw RangeError. */
    startTimer(minutes: number, phase: TimerPhase = null): void {
        if (this.disposed)
            return;
        if (!Number.isFinite(minutes) || minutes <= 0 ||
            !Number.isSafeInteger(Math.ceil(minutes * 60 * 1_000_000 + GLib.get_monotonic_time())))
            throw new RangeError('La durée du minuteur doit être finie, strictement positive et prise en charge.');
        this.remaining = minutes * 60 * 1_000_000;
        this.deadline = GLib.get_monotonic_time() + this.remaining;
        this.timerDuration = minutes * 60;
        this.timerFinished = false;
        this.phase = phase;
        this.nextPhase = null;
        this.scheduleTimer();
        this.changed();
    }

    pauseTimer(): void {
        if (this.disposed || !this.deadline)
            return;
        if (GLib.get_monotonic_time() >= this.deadline) {
            this.completeTimer();
            return;
        }
        this.remaining = this.deadline - GLib.get_monotonic_time();
        this.deadline = 0;
        this.tasks.cancel('timer');
        this.changed();
    }

    resumeTimer(): void {
        if (this.disposed || this.deadline || this.remaining <= 0)
            return;
        this.deadline = GLib.get_monotonic_time() + this.remaining;
        this.scheduleTimer();
        this.changed();
    }

    cancelTimer(): void {
        if (this.disposed)
            return;
        this.tasks.cancel('timer');
        this.deadline = 0;
        this.remaining = 0;
        this.phase = null;
        this.nextPhase = null;
        this.timerDuration = 0;
        this.timerFinished = false;
        this.changed();
    }

    destroy(): void {
        if (this.disposed)
            return;
        this.disposed = true;
        ++this.inhibitGeneration;
        this.tasks.destroy();
        if (this.cookie !== null)
            this.uninhibit(this.cookie);
        this.cookie = null;
        this.listeners.clear();
    }
}
