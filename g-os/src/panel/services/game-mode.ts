import type GioAPI from 'gi://Gio';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { disconnect } from 'gnome-extension-framework/runtime';

export const GAME_MODE_NAME = 'com.feralinteractive.GameMode';
export const GAME_MODE_PATH = '/com/feralinteractive/GameMode';
const GAME_MODE_XML = `<node><interface name="${GAME_MODE_NAME}">
<property name="ClientCount" type="i" access="read"/>
</interface></node>`;

export class GameModeMonitor {
    private readonly cleanup = new ResourceScope();
    private proxy: GioAPI.DBusProxy | null = null;
    private started = false;
    private disposed = false;

    constructor(private readonly Gio: typeof GioAPI, private readonly onChanged: () => void) {}

    start(): void {
        if (this.started || this.disposed)
            return;
        this.started = true;
        const {Gio} = this;
        const cancellable = new Gio.Cancellable();
        this.cleanup.add(() => cancellable.cancel());
        const info = Gio.DBusNodeInfo.new_for_xml(GAME_MODE_XML).interfaces[0];
        Gio.DBusProxy.new(Gio.DBus.session,
            Gio.DBusProxyFlags.DO_NOT_AUTO_START | Gio.DBusProxyFlags.GET_INVALIDATED_PROPERTIES,
            info, GAME_MODE_NAME, GAME_MODE_PATH, GAME_MODE_NAME, cancellable,
            (_source, result) => {
                let proxy: GioAPI.DBusProxy;
                try {
                    proxy = Gio.DBusProxy.new_finish(result);
                } catch (error) {
                    if (!this.disposed && !cancellable.is_cancelled())
                        console.error('G-OS GameMode monitor:', error);
                    return;
                }
                if (this.disposed) {
                    proxy.run_dispose();
                    return;
                }
                this.proxy = proxy;
                this.cleanup.add(() => proxy.run_dispose());
                for (const signal of ['g-properties-changed', 'notify::g-name-owner'] as const)
                    this.cleanup.add(disconnect(proxy, proxy.connect(signal, () => this.onChanged())));
                this.onChanged();
            });
    }

    clientCount(): number {
        if (this.disposed || !this.proxy?.get_name_owner())
            return 0;
        const count: unknown = this.proxy.get_cached_property('ClientCount')?.deep_unpack();
        if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
            console.warn('G-OS GameMode: invalid ClientCount property', count);
            return 0;
        }
        return count;
    }

    destroy(): void {
        if (this.disposed)
            return;
        this.disposed = true;
        this.proxy = null;
        this.cleanup.dispose();
    }
}
