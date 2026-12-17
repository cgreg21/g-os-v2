import Gio from 'gi://Gio';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

/**
 * Applications running in the background without a window, as GNOME lists them
 * in Quick Settings. The desktop portal publishes them on D-Bus; this service
 * only reads that list and tells when it changes. It imports nothing from GNOME
 * so it can be tested with doubles.
 */

export const BACKGROUND_MONITOR_NAME = 'org.freedesktop.background.Monitor';
export const BACKGROUND_MONITOR_PATH = '/org/freedesktop/background/monitor';
const BACKGROUND_MONITOR_XML = `<node><interface name="${BACKGROUND_MONITOR_NAME}">
<property name="BackgroundApps" type="aa{sv}" access="read"/>
<property name="version" type="u" access="read"/>
</interface></node>`;

export interface BackgroundApp {
    /** Application id, without the `.desktop` suffix. */
    appId: string;
    /** Status the application reports, when it gives one. */
    message: string | null;
}

/** A dictionary value arrives either unpacked or still wrapped in a variant. */
function text(value: any): string | null {
    const unpacked = typeof value?.deep_unpack === 'function' ? value.deep_unpack() : value;
    return typeof unpacked === 'string' && unpacked ? unpacked : null;
}

/**
 * Applications of an unpacked `BackgroundApps` property: one entry per
 * application whatever its number of instances, in a stable order.
 */
export function parseBackgroundApps(entries: unknown): BackgroundApp[] {
    const apps = new Map<string, BackgroundApp>();
    for (const entry of Array.isArray(entries) ? entries : []) {
        const appId = text(entry?.app_id);
        if (!appId)
            continue;
        const known = apps.get(appId);
        const message = text(entry?.message);
        if (!known)
            apps.set(appId, {appId, message});
        else
            known.message ??= message;
    }
    return [...apps.values()].sort((first, second) => first.appId.localeCompare(second.appId));
}

export class BackgroundAppsMonitor {
    private readonly onChanged: () => void;
    private readonly cleanup = new ResourceScope();
    private proxy: any = null;
    private started = false;
    private disposed = false;

    constructor({onChanged = () => {}}: {onChanged?: () => void}) {
        this.onChanged = onChanged;
    }

    start(): void {
        if (this.started || this.disposed)
            return;
        this.started = true;
        const cancellable = new Gio.Cancellable();
        this.cleanup.add(() => cancellable.cancel());
        const info = Gio.DBusNodeInfo.new_for_xml(BACKGROUND_MONITOR_XML).interfaces[0];
        // The portal is not started for this: without it there are simply no background apps.
        Gio.DBusProxy.new(Gio.DBus.session, Gio.DBusProxyFlags.DO_NOT_AUTO_START, info,
            BACKGROUND_MONITOR_NAME, BACKGROUND_MONITOR_PATH, BACKGROUND_MONITOR_NAME, cancellable,
            (_source: unknown, result: unknown) => {
                let proxy;
                try {
                    proxy = Gio.DBusProxy.new_finish(result as Gio.AsyncResult);
                } catch {
                    return;
                }
                if (this.disposed) {
                    proxy.run_dispose?.();
                    return;
                }
                this.proxy = proxy;
                // Cleanups run last-in first-out: the signals are disconnected before the dispose.
                this.cleanup.add(() => proxy.run_dispose?.());
                for (const signal of ['g-properties-changed', 'notify::g-name-owner'])
                    this.cleanup.add(disconnect(proxy, proxy.connect(signal, () => this.onChanged())));
                this.onChanged();
            });
    }

    /** Applications in the background right now. */
    apps(): BackgroundApp[] {
        const value = this.disposed ? null : this.proxy?.get_cached_property('BackgroundApps');
        return parseBackgroundApps(value?.recursiveUnpack?.() ?? value?.deep_unpack?.());
    }

    destroy(): void {
        if (this.disposed)
            return;
        this.disposed = true;
        this.proxy = null;
        this.cleanup.dispose();
    }
}
