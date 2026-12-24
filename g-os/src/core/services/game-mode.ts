import type GioAPI from 'gi://Gio';
import { dbusProxy, ResourceScope } from 'gnome-extension-framework/runtime';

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
        dbusProxy<GioAPI.DBusProxy>(Gio, {
            name: GAME_MODE_NAME, path: GAME_MODE_PATH, xml: GAME_MODE_XML,
            flags: Gio.DBusProxyFlags.DO_NOT_AUTO_START | Gio.DBusProxyFlags.GET_INVALIDATED_PROPERTIES,
        }, this.cleanup).then(proxy => {
            this.proxy = proxy;
            for (const signal of ['g-properties-changed', 'notify::g-name-owner'])
                this.cleanup.connect(proxy, signal, () => this.onChanged());
            this.onChanged();
        }).catch(error => {
            if (!this.disposed)
                console.error('G-OS GameMode monitor:', error);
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
