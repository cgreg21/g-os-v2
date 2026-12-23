/** The text of the QR code that lets a phone join a Wi-Fi network. */

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface WifiAccess {
    readonly name: string;
    readonly security: WifiSecurity;
    readonly password: string;
    readonly hidden: boolean;
}

/** The security of a network, from its key management in NetworkManager; null when a password is not enough to join it. */
export function wifiSecurity(keyManagement: string | null): WifiSecurity | null {
    switch (keyManagement) {
    case null:
    case 'owe': return 'nopass';
    case 'none': return 'WEP';
    case 'wpa-psk':
    case 'sae': return 'WPA';
    // A company network, where each person has an account.
    default: return null;
    }
}

const escape = (text: string): string => text.replace(/[\\;,":]/g, '\\$&');

export function wifiCode({name, security, password, hidden}: WifiAccess): string {
    const secret = security === 'nopass' ? '' : `P:${escape(password)};`;
    return `WIFI:T:${security};S:${escape(name)};${secret}${hidden ? 'H:true;' : ''};`;
}
