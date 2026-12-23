import type GLib from 'gi://GLib';
import NM from 'gi://NM';
import type St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {QrCode} from 'resource:///org/gnome/shell/ui/qrCode.js';
import {mountShellView} from 'gnome-extension-framework/ui';
import {ModalLayer} from '../../common/services/modal-layer.ts';
import {WifiCodeView} from '../components/wifi-code-view.ts';
import {wifiCode, wifiSecurity} from '../models/wifi-code.ts';

const WIRELESS = '802-11-wireless';
const SECURITY = '802-11-wireless-security';
const CODE_SIZE = 260;

type Secrets = Record<string, Record<string, unknown>>;

const keyManagement = (connection: NM.Connection) => connection.get_setting_wireless_security()?.get_key_mgmt() ?? null;

/** The Wi-Fi network in use, when a password is all it takes to join it. */
export function sharedNetwork(client: NM.Client | null | undefined): NM.RemoteConnection | null {
    const active = client?.get_active_connections().find(connection =>
        connection.get_connection_type() === WIRELESS && connection.get_state() === NM.ActiveConnectionState.ACTIVATED);
    const connection = active?.get_connection() ?? null;
    return connection && wifiSecurity(keyManagement(connection)) ? connection : null;
}

/** The password is asked to NetworkManager when it is needed, and kept nowhere. */
function readPassword(connection: NM.RemoteConnection): Promise<string> {
    return new Promise((resolve, reject) => connection.get_secrets_async(SECURITY, null, (_source, result) => {
        try {
            const secrets = ((connection.get_secrets_finish(result) as GLib.Variant).recursiveUnpack() as Secrets)[SECURITY] ?? {};
            const wepIndex = connection.get_setting_wireless_security()?.get_wep_tx_keyidx() ?? 0;
            const password = secrets.psk ?? secrets[`wep-key${wepIndex}`];
            if (typeof password !== 'string' || !password) throw new Error('No password');
            resolve(password);
        } catch (error) {
            reject(error);
        }
    }));
}

/** Shows the QR code of a network in the middle of the screen. */
export class WifiShare {
    private readonly layer = new ModalLayer(() => false);
    private disposed = false;

    constructor(private readonly decorate: (actor: St.Widget) => void) {}

    dispose(): void {
        this.disposed = true;
        this.layer.close();
    }

    async open(connection: NM.RemoteConnection): Promise<void> {
        const wireless = connection.get_setting_wireless()!;
        const name = NM.utils_ssid_to_utf8(wireless.get_ssid()!.get_data()!);
        const security = wifiSecurity(keyManagement(connection))!;
        try {
            const password = security === 'nopass' ? '' : await readPassword(connection);
            if (!this.disposed) this.show(name, wifiCode({name, security, password, hidden: wireless.get_hidden()}));
        } catch {
            // The error may quote the connection: it is not logged.
            if (!this.disposed) Main.notifyError('Partage du Wi-Fi impossible', `Le mot de passe de « ${name} » n’est pas accessible.`);
        }
    }

    private show(name: string, text: string): void {
        const code = new QrCode({width: CODE_SIZE, height: CODE_SIZE, text});
        const panel = mountShellView(WifiCodeView, {name, code}).view.node as St.Widget;
        this.layer.open(panel);
        const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.currentMonitor!.index);
        const [, , width, height] = panel.get_preferred_size();
        panel.set_position(Math.round(area.x + (area.width - width!) / 2), Math.round(area.y + (area.height - height!) / 2));
        this.decorate(panel);
    }
}
