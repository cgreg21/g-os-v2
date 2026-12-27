import {readDevices, type Device} from '../../companion/models/protocol.ts';
import type {PrefsModel} from '../models/model.ts';

const DEVICES = 'companion-devices';

export const companionDevices = (m: PrefsModel): Device[] => readDevices(m.s[DEVICES]);

/** The Shell shows the code: it also runs the server that gives it. */
export function pairDevice(m: PrefsModel): void {
    m.s['companion-pairing'] = true;
}

/** The device is disconnected at once, and has to be paired again. */
export function removeDevice(m: PrefsModel, id: string): void {
    m.s[DEVICES] = JSON.stringify(companionDevices(m).filter(device => device.id !== id));
}
