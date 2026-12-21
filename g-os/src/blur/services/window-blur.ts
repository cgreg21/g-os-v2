import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {roundedBackdropClass} from 'gnome-extension-framework/ui';
import {captureWindow, windowBlurAvailable, windowGeometry, type CaptureState, type Entry, type Signal} from 'gnome-extension-framework/ui';
import {createBackdrop} from '../components/backdrop.ts';
import {windowBlurWanted} from './window-blur-policy.ts';

/**
 * Experimental: snapshots may include Mutter's native background effects, causing
 * double blur. Every paint renders the window again; pooled, cropped targets are
 * not a performance guarantee. Unsupported transforms/clones suspend blur, never
 * window painting. Only unrotated 100%/125% views are verified. paint_to_content()
 * resamples native-fractional clients at integer resource scale, losing zero alpha.
 * Instead, borrow the current paint context and preserve its exact native pixel
 * grid, projection and modelview in a separate framebuffer for each stage view.
 */
export class WindowBlurService {
    private entries = new Map<Meta.WindowActor, Entry>();
    private pendingDisposals = new Map<Entry, number>();
    private signals: Signal[] = [];
    private running = false;
    private destroyed = false;
    private updating = false;
    private readonly state: CaptureState = {capturing: false, captureReentered: false, active: () => this.running && this.userSession()};
    private warned = false;
    private radius = 12;

    /**
     * @param themeAlpha alpha du fond déclaré par le thème (0 à 1), ou null si le thème ne déclare rien.
     */
    constructor(
        private settings: {get_boolean(key: string): boolean; get_int(key: string): number},
        private readonly themeAlpha: () => number | null = () => null,
    ) {
        this.sync();
    }

    /**
     * Suivi du thème. La clé peut être absente du schéma installé : lire une clé inexistante
     * échoue dans GSettings, donc on la lit seulement si elle existe, sinon le défaut (vrai) s'applique.
     */
    private followTheme(): boolean {
        const schema = (this.settings as {settings_schema?: {has_key(key: string): boolean} | null}).settings_schema;
        if (!schema?.has_key('window-blur-follow-theme'))
            return true;
        return this.settings.get_boolean('window-blur-follow-theme');
    }

    private userSession() {
        const mode = Main.sessionMode as typeof Main.sessionMode & {isLocked?: boolean};
        return mode.currentMode === 'user' && !mode.isLocked;
    }


    private warn(error: unknown) {
        if (!this.warned) {
            this.warned = true;
            console.warn(`G-OS experimental window blur unavailable: ${String(error)}`);
        }
    }

    private connect(signals: Signal[], object: GObject.Object, signal: string, callback: () => void) {
        signals.push([object, (object as any).connect(signal, callback)]);
    }

    private disconnect(signals: Signal[]) {
        for (const [object, id] of signals.splice(0)) {
            try {
                object.disconnect(id);
            } catch {
                // A parent may already be tearing down its children.
            }
        }
    }

    sync() {
        if (this.destroyed)
            return;
        const wanted = windowBlurWanted(
            this.settings.get_boolean('window-blur'),
            this.followTheme(),
            this.themeAlpha(),
        );
        if (!wanted || !this.userSession()) {
            this.stop();
            return;
        }
        if (!windowBlurAvailable()) {
            this.stop();
            this.warn('required capture, texture or damage APIs are missing');
            return;
        }
        const requested = this.settings.get_int('window-blur-radius');
        this.radius = Number.isFinite(requested) ? Math.min(24, Math.max(4, requested)) : 12;
        try {
            if (!this.running) {
                this.running = true;
                this.connect(this.signals, global.display, 'window-created', () => this.update());
                this.connect(this.signals, global.display, 'restacked', () => this.update());
                this.connect(this.signals, global.stage, 'before-paint', () => this.update());
            }
            this.update();
            this.damage();
        } catch (error) {
            this.stop();
            this.warn(error);
        }
    }

    private relevant(actor: Meta.WindowActor) {
        const window = actor.get_meta_window();
        return !actor.is_destroyed() && window !== null &&
            ![Meta.WindowType.DESKTOP, Meta.WindowType.DOCK, Meta.WindowType.DND].includes(window.get_window_type());
    }

    private update() {
        if (!this.running || this.updating || this.state.capturing)
            return;
        if (!this.userSession()) {
            this.stop();
            return;
        }
        this.updating = true;
        try {
            const actors = new Set(global.get_window_actors());
            for (const [actor, entry] of this.entries)
                if (!actors.has(actor) || !this.relevant(actor))
                    this.remove(entry);
            for (const actor of actors) {
                if (!this.relevant(actor))
                    continue;
                let entry = this.entries.get(actor);
                if (!entry)
                    entry = this.add(actor);
                this.updateEntry(entry);
            }
        } catch (error) {
            this.warn(error);
            this.stop();
        } finally {
            this.updating = false;
        }
    }

    private add(actor: Meta.WindowActor): Entry {
        const backdrop = createBackdrop({name: 'g-os-window-blur', visible: false});
        const effect = new (roundedBackdropClass())();
        const entry: Entry = {actor, backdrop, effect, parent: null, signals: [],
            parentSignals: [], targets: new Map(), disposed: false};
        this.entries.set(actor, entry);
        effect.setAlphaMaskProvider((context, view) => captureWindow(entry, context, view, this.state));
        backdrop.add_effect_with_name('g-os-window-blur', effect);
        this.connect(entry.signals, actor, 'destroy', () => this.remove(entry));
        this.connect(entry.signals, actor, 'parent-set', () => {
            this.update();
            this.damage();
        });
        this.connect(entry.signals, actor, 'notify', () => {
            if (!entry.disposed && !this.updating) {
                this.update();
                this.damage();
            }
        });
        this.connect(entry.signals, actor, 'damaged', () => {
            if (!this.state.capturing)
                this.damage();
        });
        this.connect(entry.signals, backdrop, 'destroy', () => this.remove(entry, true));
        return entry;
    }


    private updateEntry(entry: Entry) {
        const {actor, backdrop, effect} = entry;
        const parent = actor.get_parent();
        if (entry.parent !== parent || backdrop.get_parent() !== parent) {
            this.disconnect(entry.parentSignals);
            const previous = backdrop.get_parent();
            if (previous)
                previous.remove_child(backdrop);
            entry.parent = parent;
            if (parent) {
                this.connect(entry.parentSignals, parent, 'destroy', () => this.remove(entry));
                parent.insert_child_below(backdrop, actor);
            }
        }
        if (parent && actor.get_previous_sibling() !== backdrop)
            parent.set_child_below_sibling(backdrop, actor);
        const geometry = windowGeometry(entry, this.state.active());
        if (!geometry) {
            backdrop.hide();
            entry.targets.clear();
            return;
        }
        for (const view of entry.targets.keys())
            if (!actor.peek_stage_views().includes(view))
                entry.targets.delete(view);
        const [x, y] = backdrop.get_position();
        const [width, height] = backdrop.get_size();
        if (x !== geometry.x || y !== geometry.y)
            backdrop.set_position(geometry.x, geometry.y);
        if (width !== geometry.width || height !== geometry.height)
            backdrop.set_size(geometry.width, geometry.height);
        if (effect.blurRadius !== this.radius) {
            effect.blurRadius = this.radius;
            effect.queue_repaint();
        }
        backdrop.show();
    }


    private damage() {
        if (!this.running || this.state.capturing)
            return;
        // A lower window's damage also changes the backdrop of windows above it.
        for (const entry of this.entries.values())
            if (!entry.disposed && entry.backdrop.visible)
                entry.effect.queue_repaint();
    }

    private remove(entry: Entry, backdropDestroying = false) {
        if (entry.disposed)
            return;
        entry.disposed = true;
        this.entries.delete(entry.actor);
        this.disconnect(entry.signals);
        this.disconnect(entry.parentSignals);
        entry.targets.clear();
        const release = () => {
            // Clearing the provider deliberately restores unmasked mode.
            entry.effect.enabled = false;
            entry.effect.setAlphaMaskProvider(null);
        };
        if (!backdropDestroying && this.state.capturing) {
            // Detaching effects or destroying an actor inside its paint is unsafe.
            // Keep the empty widget alive until the current paint has unwound.
            entry.effect.setAlphaMaskProvider(() => null);
            const destroyed = entry.backdrop.connect('destroy', () => {
                const idle = this.pendingDisposals.get(entry);
                if (idle !== undefined) {
                    this.pendingDisposals.delete(entry);
                    GLib.Source.remove(idle);
                    release();
                }
            });
            const idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
                this.pendingDisposals.delete(entry);
                entry.backdrop.disconnect(destroyed);
                release();
                entry.backdrop.destroy();
                return GLib.SOURCE_REMOVE;
            });
            this.pendingDisposals.set(entry, idle);
            entry.backdrop.hide();
        } else {
            release();
            if (!backdropDestroying)
                entry.backdrop.destroy();
        }
    }

    private stop() {
        this.running = false;
        this.disconnect(this.signals);
        for (const entry of [...this.entries.values()])
            this.remove(entry);
    }

    destroy() {
        this.destroyed = true;
        this.stop();
    }
}
