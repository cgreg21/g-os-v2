import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {displayScaleApplyPayload} from '../models/display-scale.ts';

export const DISPLAY_CONFIG_BUS = 'org.gnome.Mutter.DisplayConfig';
export const DISPLAY_CONFIG_PATH = '/org/gnome/Mutter/DisplayConfig';
export const DISPLAY_CONFIG_INTERFACE = 'org.gnome.Mutter.DisplayConfig';

interface DisplayScaleState {
    serial: number;
    monitors: any[];
    logicalMonitors: any[];
    properties: any;
}

export class DisplayScaleService {
    private state: DisplayScaleState | null = null;
    private disposed = false;

    constructor(private readonly onChanged: () => void = () => {}) {}

    getState(): DisplayScaleState | null {
        return this.state;
    }

    refresh(): Promise<DisplayScaleState | null> {
        if (this.disposed)
            return Promise.resolve(null);
        return new Promise<DisplayScaleState | null>(resolve => {
            Gio.DBus.session.call(
                DISPLAY_CONFIG_BUS,
                DISPLAY_CONFIG_PATH,
                DISPLAY_CONFIG_INTERFACE,
                'GetCurrentState',
                null,
                null,
                Gio.DBusCallFlags.NONE,
                -1,
                null,
                (connection: any, result: any) => {
                    if (this.disposed) {
                        resolve(null);
                        return;
                    }
                    try {
                        const [serial, monitors, logicalMonitors, properties] =
                            connection.call_finish(result).recursiveUnpack();
                        this.state = {serial, monitors, logicalMonitors, properties};
                        this.onChanged();
                        resolve(this.state);
                    } catch (error) {
                        console.error('G-OS display scale state:', error);
                        resolve(null);
                    }
                },
            );
        }).catch(error => {
            console.error('G-OS display scale state:', error);
            return null;
        });
    }

    apply(connector: string, scale: number): Promise<boolean> {
        if (this.disposed)
            return Promise.resolve(false);
        return this.refresh().then(state => {
            if (!state)
                return false;
            const payload = displayScaleApplyPayload(state, connector, scale);
            if (!payload) {
                console.error('G-OS display scale: invalid monitor configuration');
                return false;
            }
            const dbusProperties: Record<string, any> = {};
            if (payload.properties.layout !== undefined)
                dbusProperties['layout-mode'] = new GLib.Variant('u', payload.properties.layout);
            const parameters = new GLib.Variant(
                '(uua(iiduba(ssa{sv}))a{sv})',
                [payload.serial, 2, payload.logicalMonitors, dbusProperties],
            );
            return new Promise<boolean>(resolve => {
                Gio.DBus.session.call(
                    DISPLAY_CONFIG_BUS,
                    DISPLAY_CONFIG_PATH,
                    DISPLAY_CONFIG_INTERFACE,
                    'ApplyMonitorsConfig',
                    parameters,
                    null,
                    Gio.DBusCallFlags.NONE,
                    -1,
                    null,
                    (connection: any, result: any) => {
                        if (this.disposed) {
                            resolve(false);
                            return;
                        }
                        try {
                            connection.call_finish(result);
                            void this.refresh().then(() => resolve(true));
                        } catch (error) {
                            console.error('G-OS display scale:', error);
                            resolve(false);
                        }
                    },
                );
            }).catch(error => {
                console.error('G-OS display scale:', error);
                return false;
            });
        });
    }

    destroy(): void {
        this.disposed = true;
    }
}
